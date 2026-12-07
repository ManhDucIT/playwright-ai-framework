import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { siteKey } from '../../src/core/ui-targets';
import { detectOpenQuestions, isPathInside, slugify, type CanonicalSpec, type Step } from './spec';

const HEADER = /^#\s+(?:((?:C\d+)|(?:[A-Z][A-Z0-9]+(?:-[A-Z0-9]+)*-\d+))\s*[:\-–—]\s*)?(.+?)\s*$/;
const KV = /^(id|title|priority|tags|type|ui[ -]sites|preconditions?|steps?|notes?)\s*:\s*(.*)$/i;
const STEP = /^(\d+)[.)]\s+(.*)$/;
const EXPECTED = /^expected(?:\s+result)?\s*:\s*(.*)$/i;
const titlePlaceholder = '<ID : Title>';
const typePlaceholder = '<ui | api | hybrid>';
const priorityPlaceholder = '<critical | highest | high | medium | low | lowest | blank>';
const tagsPlaceholder = '<tags separated by comma | blank>';
const uiSitesPlaceholder = '<name of sites in case multi-sites testing | blank>';
const actionPlaceholder = '<Action>';
const expectedPlaceholder = '<Expected result>';

export interface RawCase {
  id?: string;
  title: string;
  priority?: string;
  tags: string[];
  uiSites?: string[];
  type?: string;
  preconditions: string[];
  steps: Step[];
  notes: string[];
}

function normalizePriority(p?: string): CanonicalSpec['priority'] {
  const v = (p ?? '').toLowerCase();
  if (/crit|blocker|p0/.test(v)) return 'critical';
  if (/high|p1/.test(v)) return 'high';
  if (/low|p3/.test(v)) return 'low';
  return 'medium';
}

/**
 * Lenient parser for the plain-text manual-case format documented in README.
 * One "# [ID:] Title" header per case, then Priority/Tags/Type/UI Sites/Preconditions/Steps/Notes.
 */
export function parseTxtCases(text: string): RawCase[] {
  const cases: RawCase[] = [];
  let cur: RawCase | undefined;
  let section: 'meta' | 'pre' | 'steps' | 'notes' = 'meta';
  let lastStep: Step | undefined;

  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) continue;

    const header = line.match(HEADER);
    if (header) {
      cur = { id: header[1], title: header[2], tags: [], preconditions: [], steps: [], notes: [] };
      cases.push(cur);
      section = 'meta';
      lastStep = undefined;
      continue;
    }
    if (!cur) continue; // ignore anything before the first header

    const kv = line.match(KV);
    if (kv) {
      const key = kv[1].toLowerCase();
      const value = kv[2].trim();
      if (key === 'id') cur.id = value;
      else if (key === 'title') cur.title = value;
      else if (key === 'priority') cur.priority = value === priorityPlaceholder ? undefined : value;
      else if (key === 'type') cur.type = value.toLowerCase();
      else if (key === 'ui sites' || key === 'ui-sites') {
        cur.uiSites =
          value && value !== uiSitesPlaceholder
            ? [...new Set(value.split(',').map((site) => siteKey.parse(site.trim())))]
            : [];
      } else if (key === 'tags')
        cur.tags = (value === tagsPlaceholder ? '' : value)
          .split(/[,;]/)
          .map((t) => t.trim().replace(/^@/, ''))
          .filter(Boolean);
      else if (key.startsWith('precondition')) {
        section = 'pre';
        if (value) cur.preconditions.push(value);
      } else if (key.startsWith('step')) {
        section = 'steps';
      } else {
        section = 'notes';
        if (value) cur.notes.push(value);
      }
      continue;
    }

    const bullet = line.replace(/^[-*•]\s+/, '');
    const stepMatch = line.match(STEP);

    if (stepMatch && (section === 'steps' || section === 'meta')) {
      section = 'steps';
      const [action, ...rest] = stepMatch[2].split(/\s*(?:=>|→)\s*/);
      lastStep = { action: action.trim(), expected: rest.join(' ').trim() };
      cur.steps.push(lastStep);
    } else if (section === 'pre') {
      cur.preconditions.push(bullet);
    } else if (section === 'notes') {
      cur.notes.push(bullet);
    } else if (section === 'steps' && lastStep) {
      const exp = line.match(EXPECTED);
      if (exp) lastStep.expected = [lastStep.expected, exp[1]].filter(Boolean).join(' ');
      else if (lastStep.expected) lastStep.expected += ` ${line}`;
      else lastStep.action += ` ${line}`;
    }
  }
  return cases;
}

export function requireManualCasePath(input: string): string {
  const absolute = path.resolve(input);
  if (!isPathInside(path.resolve('manual-cases'), absolute) || path.extname(absolute) !== '.txt') {
    throw new Error(`Invalid manual case path "${input}". Put local .txt files under manual-cases/.`);
  }
  return absolute;
}

/** Validate the existing path components before reading or creating files. */
export function requireManualCaseLocation(input: string): string {
  const absolute = path.resolve(input);
  const relative = path.relative(process.cwd(), absolute);
  const root = path.resolve('manual-cases');
  if (isPathInside(root, absolute)) {
    let existing = absolute;
    while (fs.lstatSync(existing, { throwIfNoEntry: false }) === undefined) {
      existing = path.dirname(existing);
    }
    const expected = path.resolve(fs.realpathSync(process.cwd()), path.relative(process.cwd(), existing));
    if (!fs.lstatSync(existing).isSymbolicLink() && fs.realpathSync(existing) === expected) return absolute;
  }
  throw new Error(`Invalid manual case path "${relative}". Use a real path under manual-cases/.`);
}

export const manualCaseTemplate = `# ${titlePlaceholder}
Type: ${typePlaceholder}
Priority: ${priorityPlaceholder}
Tags: ${tagsPlaceholder}
UI Sites: ${uiSitesPlaceholder}
Preconditions:
Steps:
1. ${actionPlaceholder} => ${expectedPlaceholder}
`;

export function generatedCaseId(file: string, index: number, includePath = true): string {
  const fileSlug = slugify(path.basename(file, path.extname(file))).toUpperCase() || 'LOCAL';
  const sourceRef = file.split(path.sep).join('/');
  // The path key also identifies cases imported before the input directory was flattened.
  const fileKey = includePath
    ? `-${createHash('sha256').update(sourceRef).digest('hex').slice(0, 12).toUpperCase()}`
    : '';
  return `TC-${fileSlug}${fileKey}-${index + 1}`;
}

export function rawToSpec(raw: RawCase, file: string, index: number): CanonicalSpec {
  requireManualCasePath(file);
  if (raw.id && /^C\d+$/.test(raw.id)) {
    throw new Error(`Case ${raw.id} in ${file} has a TestRail ID. Use testrail:pull for TestRail cases.`);
  }
  if (
    raw.title === titlePlaceholder ||
    raw.title === '<Title>' ||
    raw.type === typePlaceholder ||
    raw.steps.some(({ action, expected }) => action === actionPlaceholder || expected === expectedPlaceholder)
  ) {
    throw new Error(
      `Unfilled template in ${file}. Fill in the title, type, and each action and expected result.`,
    );
  }
  const sourceRef = file.split(path.sep).join('/');
  const id = raw.id ?? generatedCaseId(file, index);
  const type = (['ui', 'api', 'hybrid'] as const).find((t) => t === raw.type) ?? 'unknown';
  return {
    id,
    source: 'local',
    source_ref: sourceRef,
    title: raw.title,
    type,
    priority: normalizePriority(raw.priority),
    tags: raw.tags,
    ...(raw.uiSites?.length ? { ui_sites: raw.uiSites } : {}),
    automatable: 'unknown',
    status: 'draft',
    open_questions: detectOpenQuestions(raw.steps),
    preconditions: raw.preconditions,
    steps: raw.steps,
    notes: raw.notes,
  };
}

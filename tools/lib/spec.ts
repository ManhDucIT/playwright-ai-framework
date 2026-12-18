import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { z } from 'zod';
import { siteKey } from '../../src/core/ui-targets';

/** C1234 (TestRail) or PREFIX-NAME-123 (local). Used in test titles as [ID]. */
export const ID_PATTERN = /^(?:C\d+|[A-Z][A-Z0-9]+(?:-[A-Z0-9]+)*-\d+)$/;

export const frontMatterSchema = z.object({
  id: z.string().regex(ID_PATTERN, 'id must look like C1234 or TC-LOGIN-001'),
  source: z.enum(['testrail', 'local', 'explore']),
  source_ref: z.string().optional(),
  title: z.string().min(3),
  type: z.enum(['ui', 'api', 'hybrid', 'unknown']).default('unknown'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  tags: z.array(z.string()).default([]),
  ui_sites: z.array(siteKey).min(1).optional(),
  automatable: z.enum(['yes', 'partial', 'no', 'unknown']).default('unknown'),
  analysis_status: z.enum(['ready', 'blocked']).optional(),
  automation_scope: z.string().trim().min(1).optional(),
  status: z.enum(['draft', 'reviewed', 'automated']).default('draft'),
  automated_in: z.string().optional(),
  open_questions: z.array(z.string()).default([]),
});

export interface Step {
  action: string;
  expected: string;
}

export type FrontMatter = z.infer<typeof frontMatterSchema>;

export interface CanonicalSpec extends FrontMatter {
  preconditions: string[];
  steps: Step[];
  notes: string[];
}

export function slugify(text: string, max = 50): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');
}

const escapeCell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
const unescapeCell = (s: string): string =>
  s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\\\|/g, '|')
    .trim();

export function renderSpec(spec: CanonicalSpec): string {
  const { preconditions, steps, notes, ...front } = spec;
  const lines: string[] = [
    '---',
    YAML.stringify(front).trimEnd(),
    '---',
    '',
    `# ${spec.id}: ${spec.title}`,
    '',
  ];
  lines.push(
    '## Preconditions',
    ...(preconditions.length ? preconditions.map((p) => `- ${p}`) : ['- _none_']),
    '',
  );
  lines.push('## Steps', '| # | Action | Expected |', '|---|--------|----------|');
  steps.forEach((s, i) => lines.push(`| ${i + 1} | ${escapeCell(s.action)} | ${escapeCell(s.expected)} |`));
  if (notes.length) lines.push('', '## Notes', ...notes.map((n) => `- ${n}`));
  return lines.join('\n') + '\n';
}

export function parseSpec(markdown: string): CanonicalSpec {
  const text = markdown.replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('Spec has no YAML front matter');
  const front = frontMatterSchema.parse(YAML.parse(m[1]));
  const body = m[2];

  const sections = new Map<string, string[]>();
  let current = '';
  for (const line of body.split('\n')) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) {
      current = h[1].toLowerCase();
      sections.set(current, []);
    } else if (current) {
      sections.get(current)?.push(line);
    }
  }

  const bullets = (name: string): string[] =>
    (sections.get(name) ?? [])
      .map((l) => l.match(/^\s*[-*]\s+(.*)$/)?.[1]?.trim())
      .filter((v): v is string => !!v && v !== '_none_');

  const steps: Step[] = [];
  for (const line of sections.get('steps') ?? []) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line
      .trim()
      .split(/(?<!\\)\|/)
      .slice(1, -1)
      .map(unescapeCell);
    if (cells.length < 3 || cells[0] === '#' || /^-+$/.test(cells[0])) continue;
    steps.push({ action: cells[1], expected: cells[2] });
  }

  return { ...front, preconditions: bullets('preconditions'), steps, notes: bullets('notes') };
}

export function listFiles(dir: string, ext: string): string[] {
  const out: string[] = [];
  function walk(folder: string): void {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules') walk(path.join(folder, entry.name));
      } else if (entry.isFile() && entry.name.endsWith(ext)) out.push(path.join(folder, entry.name));
    }
  }
  if (fs.existsSync(dir)) walk(dir);
  return out.sort();
}

export function matchesFilename(file: string, id: string): boolean {
  const name = path.basename(file);
  return name === `${id}.md` || name.startsWith(`${id}-`);
}

export function findSpecFile(dir: string, id: string): string | undefined {
  return listFiles(dir, '.md').find(
    (file) => matchesFilename(file, id) && parseSpec(fs.readFileSync(file, 'utf8')).id === id,
  );
}

// A snapshot for one import only. Explicit IDs can skip unrelated files, including their YAML.
export function indexSpecs(dir: string, ids?: ReadonlySet<string>) {
  const index = new Map<string, { file: string; spec: CanonicalSpec; content: string }>();
  for (const file of listFiles(dir, '.md')) {
    if (ids) {
      const name = path.basename(file, '.md');
      // A local ID can itself contain '-' and share a prefix with another ID.
      const parts = name.split('-');
      if (!parts.some((_, i) => ids.has(parts.slice(0, i + 1).join('-')))) continue;
    }
    const content = fs.readFileSync(file, 'utf8');
    const spec = parseSpec(content);
    if (ids && !ids.has(spec.id)) continue;
    if (!matchesFilename(file, spec.id)) throw new Error(`Filename does not match ${spec.id}: ${file}`);
    if (index.has(spec.id)) throw new Error(`Duplicate case ID ${spec.id} under ${dir}`);
    index.set(spec.id, { file, spec, content });
  }
  return index;
}

export type WriteResult = 'written' | 'skipped-reviewed' | 'unchanged';

export function isPathInside(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

/** The test path before the .spec.ts or .auth.spec.ts suffix is chosen. */
export function testPathStem(file: string, spec: Pick<CanonicalSpec, 'source' | 'type'>): string {
  const branch = spec.source === 'testrail' ? 'testrail' : 'local';
  const root = path.join('specs', branch);
  if (!isPathInside(root, file)) throw new Error(`Move the canonical spec under ${root}/`);
  if (spec.type === 'unknown') throw new Error('Test type has not been classified');
  const suite = spec.type === 'hybrid' ? 'e2e' : spec.type;
  return path
    .join('tests', suite, branch, path.relative(root, file).slice(0, -'.md'.length))
    .split(path.sep)
    .join('/');
}

/** Writes a spec; never clobbers a spec a human already moved past `draft` unless force=true. */
export function writeSpec(
  dir: string,
  spec: CanonicalSpec,
  force = false,
  subdirectory?: string,
  index?: ReturnType<typeof indexSpecs>,
): { result: WriteResult; file: string } {
  if (!ID_PATTERN.test(spec.id)) throw new Error(`Invalid spec ID: ${spec.id}`);
  const cached = index?.get(spec.id);
  const existing = index ? cached?.file : findSpecFile(dir, spec.id);
  if (existing && !isPathInside(dir, existing)) throw new Error(`Spec must be under ${dir}`);
  const previous = existing ? fs.readFileSync(existing, 'utf8') : undefined;
  if (existing && previous !== undefined && !force) {
    // Recheck the current file before overwriting a draft in a long import.
    const current = cached?.content === previous ? cached.spec : parseSpec(previous);
    if (current.id !== spec.id) throw new Error(`Case ID changed in ${existing}`);
    if (current.status !== 'draft') return { result: 'skipped-reviewed', file: existing };
  }
  const destination =
    subdirectory === undefined && existing ? path.dirname(existing) : path.join(dir, subdirectory ?? '');
  if (!isPathInside(dir, destination)) throw new Error(`Spec destination must be under ${dir}`);

  const content = renderSpec(spec);
  if (existing && destination === path.dirname(existing) && previous === content) {
    return { result: 'unchanged', file: existing };
  }
  const title = spec.title.normalize('NFD').replace(/\p{M}/gu, '').replace(/[Đđ]/g, 'd');
  const file = path.join(destination, existing ? path.basename(existing) : `${spec.id}-${slugify(title)}.md`);
  fs.mkdirSync(dir, { recursive: true });
  let parent = destination;
  while (!fs.existsSync(parent)) parent = path.dirname(parent);
  if (!isPathInside(fs.realpathSync(dir), fs.realpathSync(parent))) {
    throw new Error(`Spec destination must be under ${dir}`);
  }
  fs.mkdirSync(destination, { recursive: true });
  if (existing && existing !== file) {
    if (fs.existsSync(file)) throw new Error(`Spec destination already exists: ${file}`);
    fs.renameSync(existing, file);
  }
  if (content !== previous) fs.writeFileSync(file, content, { flag: existing ? 'w' : 'wx' });
  index?.set(spec.id, { file, spec, content });
  return { result: 'written', file };
}

/** Deterministic ambiguity checks done at ingest time; the test-analyst agent adds the semantic ones. */
export function detectOpenQuestions(steps: Step[]): string[] {
  const q: string[] = [];
  if (steps.length === 0) q.push('No steps defined.');
  for (const field of ['action', 'expected'] as const) {
    const missing = steps.flatMap((step, i) => (step[field].trim() ? [] : [i + 1]));
    if (!missing.length) continue;
    const subject = missing.length === 1 ? `Step ${missing[0]} has` : `Steps ${missing.join(', ')} have`;
    const detail =
      field === 'action' ? 'action: what should be done?' : 'expected result: what must be verified?';
    q.push(`${subject} no ${detail}`);
  }
  return q;
}

export function automationBlockers(spec: CanonicalSpec): string[] {
  const issues: string[] = [];
  if (spec.analysis_status !== 'ready') {
    issues.push(
      spec.analysis_status === 'blocked'
        ? 'Analysis marked this case blocked'
        : 'No passing analysis recorded',
    );
  }
  if (spec.type === 'unknown') issues.push('Test type has not been classified');
  if (spec.automatable === 'unknown') issues.push('Automatability has not been assessed');
  if (spec.automatable === 'no') issues.push('Case is not automatable');
  if (spec.automatable === 'partial' && !spec.automation_scope)
    issues.push('Partial automation scope is missing');
  const questions = spec.open_questions.map((question) => question.trim() || 'open_questions must be empty');
  return [...new Set([...issues, ...questions, ...detectOpenQuestions(spec.steps)])];
}

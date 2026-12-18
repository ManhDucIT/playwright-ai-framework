import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { prepareReview } from './lib/review-spec';
import { requireApiTarget } from '../src/core/api-target';
import { caseTime, startAutomation } from './lib/case-time';
import { scanTestIds } from './lib/coverage';
import { requireUiTarget } from '../src/core/ui-targets';
import {
  automationBlockers,
  ID_PATTERN,
  isPathInside,
  listFiles,
  matchesFilename,
  parseSpec,
  testPathStem,
  type CanonicalSpec,
} from './lib/spec';

interface SpecFile {
  file: string;
  spec?: CanonicalSpec;
  error?: string;
  requestedId?: string;
}

function readSpec(file: string): SpecFile {
  try {
    return { file, spec: parseSpec(fs.readFileSync(file, 'utf8')) };
  } catch (error) {
    return { file, error: (error as Error).message };
  }
}

function selectSpecs(selectors: string[], files: SpecFile[], mode: string): SpecFile[] {
  if (selectors.length === 1 && selectors[0] === 'all') {
    if (mode === 'automate')
      throw new Error('automate all is not supported. Select case IDs or a spec folder.');
    return files;
  }

  if (selectors.every((value) => ID_PATTERN.test(value))) {
    const byId = new Map<string, SpecFile[]>();
    const invalid = files.filter((row) => !row.spec);
    for (const row of files) {
      if (!row.spec) continue;
      const group = byId.get(row.spec.id) ?? [];
      group.push(row);
      byId.set(row.spec.id, group);
    }
    return [...new Set(selectors)].flatMap((id) => {
      const matches = [...(byId.get(id) ?? []), ...invalid.filter((row) => matchesFilename(row.file, id))];
      return matches.length
        ? matches
        : [{ file: '-', requestedId: id, error: 'Spec not found. Import it first.' }];
    });
  }

  if (selectors.length !== 1) throw new Error('Select one spec folder or a list of case IDs.');
  const folder = path.resolve(selectors[0]);
  const roots = ['specs/local', 'specs/testrail'];
  if (!roots.some((root) => isPathInside(root, folder))) {
    throw new Error('Select a folder under specs/local or specs/testrail, or provide case IDs.');
  }
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) {
    throw new Error(`Spec folder not found: ${selectors[0]}`);
  }
  return files.filter(({ file }) => isPathInside(folder, file));
}

function cell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

// Share one small inventory with the analyst. Only filenames leave this search.
// A name match is a lead for reuse, never evidence of behaviour.
function reuseHints(selected: SpecFile[]): string {
  const words = (value: string) => value.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  const terms = new Set(
    selected.flatMap(({ spec }) =>
      spec
        ? words([spec.id, spec.title, ...spec.tags, ...spec.steps.map((step) => step.action)].join(' '))
        : [],
    ),
  );
  const paths = [
    'src/ui',
    'src/flows',
    'src/fixtures',
    'src/api/clients',
    'src/api/schemas',
    'src/data',
  ].flatMap((dir) => listFiles(dir, '.ts'));
  if (paths.length <= 10) return `Reuse inventory (${paths.length} files) ${paths.join(', ')}`;
  const matches = paths
    .map((file) => ({
      file,
      score: words(path.basename(file, '.ts')).filter((word) => terms.has(word)).length,
    }))
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score);
  return `Possible reuse (${matches.length} filename matches) ${matches
    .slice(0, 10)
    .map((item) => item.file)
    .join(', ')}`;
}

export function specsScope(args: string[], log: (line: string) => void = console.log): number {
  const startedAt = require.main === module ? Math.floor(performance.timeOrigin) : Date.now();
  const [mode, ...selectors] = args;
  const start = mode === 'analyze' && selectors[0] === '--start';
  const review = mode === 'automate' && selectors[0] === '--review';
  if (start || review) selectors.shift();
  if ((mode !== 'analyze' && mode !== 'automate') || selectors.length === 0) {
    throw new Error('Usage: npm run specs:scope -- <analyze|automate> <case ID(s)|spec folder>');
  }

  const files = listFiles('specs', '.md').map(readSpec);
  const counts = new Map<string, number>();
  const titles = new Map<string, string[]>();
  for (const { spec } of files) {
    if (!spec) continue;
    counts.set(spec.id, (counts.get(spec.id) ?? 0) + 1);
    if (mode !== 'analyze') continue;
    const title = spec.title.trim().toLowerCase();
    const ids = titles.get(title) ?? [];
    ids.push(spec.id);
    titles.set(title, ids);
  }
  const selected = selectSpecs(selectors, files, mode);
  if (!selected.length) throw new Error(`No Markdown specs found for ${selectors.join(' ')}`);

  let blocked = 0;
  const automation = mode === 'automate';
  const implementations = automation ? undefined : scanTestIds('.');
  const testPathHeader = automation ? ' Test path stem | UI sites |' : '';
  log(`| Case ID | Spec | Verdict | Details | Next action |${testPathHeader}`);
  log(`| --- | --- | --- | --- | --- |${automation ? ' --- | --- |' : ''}`);
  for (const { file, spec, error, requestedId } of selected) {
    const id = spec?.id ?? requestedId ?? '-';
    const blockers = error ? [error] : [];
    let stem = '-';
    let targetBlocked = false;
    if (spec) {
      if (!matchesFilename(file, spec.id)) blockers.push(`Filename does not match ${spec.id}`);
      if ((counts.get(spec.id) ?? 0) > 1) blockers.push(`Duplicate case ID ${spec.id} under specs/`);
      if (automation) {
        blockers.push(...automationBlockers(spec));
        if (!blockers.length && spec.status !== 'automated') {
          try {
            stem = testPathStem(file, spec);
          } catch (error) {
            blockers.push((error as Error).message);
          }
          if (review) {
            try {
              if (spec.type !== 'api' && !spec.ui_sites?.length) requireUiTarget('default');
              if (spec.type !== 'ui') requireApiTarget();
            } catch (error) {
              targetBlocked = true;
              blockers.push((error as Error).message);
            }
          }
          for (const site of new Set(spec.ui_sites)) {
            try {
              requireUiTarget(site);
            } catch (error) {
              targetBlocked = true;
              blockers.push((error as Error).message);
            }
          }
        }
      }
    }
    const details = [...blockers];
    if (spec && implementations) {
      const existing = implementations.get(spec.id);
      const similar = titles.get(spec.title.trim().toLowerCase()) ?? [];
      if (existing) details.push(`Existing test: ${existing}`);
      if (similar.length > 1) {
        const examples = similar
          .slice(0, 6)
          .filter((other) => other !== spec.id)
          .slice(0, 5);
        details.push(`Same title: ${examples.join(', ')}${similar.length > 6 ? ' …' : ''}`);
      }
      if (start) details.push(`${spec.type}, ${spec.steps.length} steps, ${spec.open_questions.length} open`);
    }
    const verdict = blockers.length
      ? 'blocked'
      : mode === 'analyze'
        ? 'selected'
        : spec?.status === 'automated'
          ? 'already automated'
          : 'ready';
    if (blockers.length) blocked++;
    const next = targetBlocked
      ? 'Set the missing or invalid URL in .env'
      : blockers.length && id !== '-'
        ? `\`$analyze ${id}\``
        : '-';
    log(
      `| ${cell(id)} | ${cell(file.split(path.sep).join('/'))} | ${verdict} | ${cell(details.join(' / ') || '-')} | ${next} |${automation ? ` ${cell(stem)} | ${cell(spec?.ui_sites?.join(', ') || '-')} |` : ''}`,
    );
  }
  if (!blocked && start) log(reuseHints(selected));
  if (!blocked && review) {
    const changes = selected.flatMap(({ file, spec }) =>
      spec?.status === 'draft' ? [prepareReview(file, spec)] : [],
    );
    for (const { file, original, reviewed } of changes) {
      if (fs.readFileSync(file, 'utf8') !== original) throw new Error(`Spec changed during review: ${file}`);
      fs.writeFileSync(file, reviewed);
    }
    log(`Reviewed ${changes.length} draft(s).`);
    const reviewedAt = Date.now();
    for (const { spec } of selected) {
      if (spec && spec.status !== 'automated') startAutomation(spec.id, startedAt, reviewedAt);
    }
  }
  if (!blocked && selected.length === 1 && selected[0].spec) {
    const { id } = selected[0].spec;
    if (start) caseTime(id, 'start', startedAt);
    if (automation && !review) caseTime(id, 'preflight');
  }
  if (blocked) {
    log(
      `\n${blocked}/${selected.length} spec(s) blocked. ${mode === 'automate' ? 'Automation did not start for any case.' : 'Fix invalid specs before analyzing them.'}`,
    );
    return 1;
  }
  return 0;
}

if (require.main === module)
  try {
    process.exitCode = specsScope(process.argv.slice(2));
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }

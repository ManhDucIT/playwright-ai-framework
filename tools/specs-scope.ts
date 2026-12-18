import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { caseTime } from './lib/case-time';
import { scanTestIds } from './lib/coverage';
import { requireUiTarget } from '../src/core/ui-targets';
import {
  automationBlockers,
  ID_PATTERN,
  isPathInside,
  listFiles,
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

function matchesFilename(file: string, id: string): boolean {
  const name = path.basename(file);
  return name === `${id}.md` || name.startsWith(`${id}-`);
}

function selectSpecs(selectors: string[], files: SpecFile[], mode: string): SpecFile[] {
  if (selectors.length === 1 && selectors[0] === 'all') {
    if (mode === 'automate')
      throw new Error('automate all is not supported. Select case IDs or a spec folder.');
    return files;
  }

  if (selectors.every((value) => ID_PATTERN.test(value))) {
    return [...new Set(selectors)].flatMap((id) => {
      const matches = files.filter(({ file, spec }) => (spec ? spec.id === id : matchesFilename(file, id)));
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

function main(): void {
  const startedAt = Date.now();
  const [mode, ...selectors] = process.argv.slice(2);
  const start = mode === 'analyze' && selectors[0] === '--start';
  if (start) selectors.shift();
  if ((mode !== 'analyze' && mode !== 'automate') || selectors.length === 0) {
    throw new Error('Usage: npm run specs:scope -- <analyze|automate> <case ID(s)|spec folder>');
  }

  const files = listFiles('specs', '.md').map(readSpec);
  const counts = new Map<string, number>();
  const titles = new Map<string, string[]>();
  for (const { spec } of files) {
    if (!spec) continue;
    counts.set(spec.id, (counts.get(spec.id) ?? 0) + 1);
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
  console.log(`| Case ID | Spec | Verdict | Details | Next action |${testPathHeader}`);
  console.log(`| --- | --- | --- | --- | --- |${automation ? ' --- | --- |' : ''}`);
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
      const similar = titles.get(spec.title.trim().toLowerCase())?.filter((other) => other !== spec.id);
      if (existing) details.push(`Existing test: ${existing}`);
      if (similar?.length) details.push(`Same title: ${similar.join(', ')}`);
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
      ? 'Set the missing or invalid UI URL in .env'
      : blockers.length && id !== '-'
        ? `\`$analyze ${id}\``
        : '-';
    console.log(
      `| ${cell(id)} | ${cell(file.split(path.sep).join('/'))} | ${verdict} | ${cell(details.join(' / ') || '-')} | ${next} |${automation ? ` ${cell(stem)} | ${cell(spec?.ui_sites?.join(', ') || '-')} |` : ''}`,
    );
  }
  if (!blocked && selected.length === 1 && selected[0].spec) {
    const { id } = selected[0].spec;
    if (start) caseTime(id, 'start', startedAt);
    if (automation) caseTime(id, 'preflight');
  }
  if (blocked) {
    console.log(
      `\n${blocked}/${selected.length} spec(s) blocked. ${mode === 'automate' ? 'Automation did not start for any case.' : 'Fix invalid specs before analyzing them.'}`,
    );
    process.exitCode = 1;
  }
}

try {
  main();
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}

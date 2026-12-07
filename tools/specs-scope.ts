import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { requireUiTarget } from '../src/core/ui-targets';
import {
  detectOpenQuestions,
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

function automationBlockers(spec: CanonicalSpec): string[] {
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

function cell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function main(): void {
  const [mode, ...selectors] = process.argv.slice(2);
  if ((mode !== 'analyze' && mode !== 'automate') || selectors.length === 0) {
    throw new Error('Usage: npm run specs:scope -- <analyze|automate> <case ID(s)|spec folder>');
  }

  const files = listFiles('specs', '.md').map(readSpec);
  const counts = new Map<string, number>();
  for (const { spec } of files) {
    if (spec) counts.set(spec.id, (counts.get(spec.id) ?? 0) + 1);
  }
  const selected = selectSpecs(selectors, files, mode);
  if (!selected.length) throw new Error(`No Markdown specs found for ${selectors.join(' ')}`);

  let blocked = 0;
  const automation = mode === 'automate';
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
      `| ${cell(id)} | ${cell(file.split(path.sep).join('/'))} | ${verdict} | ${cell(blockers.join(' / ') || '-')} | ${next} |${automation ? ` ${cell(stem)} | ${cell(spec?.ui_sites?.join(', ') || '-')} |` : ''}`,
    );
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

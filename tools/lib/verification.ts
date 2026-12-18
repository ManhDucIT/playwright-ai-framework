import fs from 'node:fs';
import path from 'node:path';
import { scanTestIds } from './coverage';
import { automationBlockers, indexSpecs, ID_PATTERN, testPathStem } from './spec';
import type { TestRun } from './run-report';

function exactFile(file: string): string {
  return `(?:^|/)${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`;
}

export function verificationPlan(selection: string | string[], setup: string[], root = '.') {
  const requested = new Set(typeof selection === 'string' ? [selection] : selection);
  const ids = [...requested];
  if (!ids.length || ids.some((id) => !ID_PATTERN.test(id)))
    throw new Error('Usage: npm run check -- --case <ID...> [tests/setup/*.setup.ts ...]');
  const specs = indexSpecs(path.join(root, 'specs'), requested);
  const tests = scanTestIds(root, requested);
  const files = new Set<string>();
  const projects = new Set<string>();
  for (const id of ids) {
    const item = specs.get(id);
    if (!item) throw new Error(`Missing canonical spec for ${id}`);
    const { file, spec } = item;
    const blockers = automationBlockers(spec);
    if (spec.status === 'draft') blockers.push('Review the spec before verification');
    if (blockers.length) throw new Error(`${id}: ${blockers.join('\n')}`);
    const stem = testPathStem(path.relative(root, file), spec);
    const test = tests.get(id);
    const suite = stem.split('/')[1];
    if (!test?.startsWith(`tests/${suite}/`)) throw new Error(`Missing [${id}] test in tests/${suite}/`);
    const auth = test.endsWith('.auth.spec.ts');
    if (auth && suite === 'api') throw new Error('API tests cannot use browser sessions.');
    if (!auth && setup.length) throw new Error('Only .auth.spec.ts cases can select setup files.');
    if (auth && spec.ui_sites?.length && !setup.length)
      throw new Error('Specify the required site setup files.');
    files.add(test);
    projects.add((suite === 'ui' ? 'ui-chromium' : suite) + (auth ? '-auth' : ''));
  }
  if (projects.size !== 1) throw new Error('Group cases by Playwright project and session setup.');
  const [project] = projects;
  const auth = project.endsWith('-auth');
  for (const name of setup) {
    if (
      !/^tests\/setup\/[\w.-]+\.setup\.ts$/.test(name) ||
      !fs.statSync(path.join(root, name), { throwIfNoEntry: false })?.isFile()
    ) {
      throw new Error(`Invalid setup file: ${name}`);
    }
  }

  return {
    ids,
    tests,
    project,
    setup: auth ? setup.map(exactFile) : undefined,
    args: [
      ...[...files].map(exactFile),
      `--project=${project}`,
      '--grep',
      `\\[(?:${ids.join('|')})\\]`,
      '--repeat-each=3',
      '--retries=0',
      ...(auth ? ['--no-deps'] : []),
    ],
  };
}

// A Playwright exit code of zero also covers skipped tests and expected failures.
export function checkRepeats(runs: TestRun[], id: string, project: string): void {
  if (
    !runs.length ||
    runs.some(
      (run) => run.caseId !== id || run.project !== project || run.status !== 'passed' || run.retry !== 0,
    )
  ) {
    throw new Error(`${id} requires three passing runs with no retries.`);
  }
  const repeats = new Map<string, number[]>();
  for (const run of runs) {
    const key = JSON.stringify([run.file, run.title]);
    const indices = repeats.get(key) ?? [];
    indices.push(run.repeat);
    repeats.set(key, indices);
  }
  for (const indices of repeats.values()) {
    if (indices.sort().join() !== '0,1,2') throw new Error(`Incomplete or duplicate repetitions for ${id}`);
  }
}

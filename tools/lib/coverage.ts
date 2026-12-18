import fs from 'node:fs';
import path from 'node:path';
import { listFiles, parseSpec, type CanonicalSpec } from './spec';

const TEST_CALL = /\btest\(\s*(['"`])\[([^\]]+)\]/g;

export interface CoverageRow {
  id: string;
  title: string;
  state: 'automated' | 'not-automated' | 'not-automatable' | 'needs-clarification';
  testFile?: string;
}

export interface CoverageReport {
  rows: CoverageRow[];
  orphanTests: { id: string; file: string }[];
  invalidSpecs: { file: string; error: string }[];
}

export function scanTestIds(root: string, requestedIds?: ReadonlySet<string>): Map<string, string> {
  const ids = new Map<string, string>();
  for (const f of listFiles(path.join(root, 'tests'), '.spec.ts')) {
    const file = path.relative(root, f).split(path.sep).join('/');
    if (file.startsWith('tests/unit/')) continue;
    const text = fs.readFileSync(f, 'utf8');
    for (const [, , id] of text.matchAll(TEST_CALL)) {
      if (requestedIds && !requestedIds.has(id)) continue;
      if (requestedIds && ids.has(id) && ids.get(id) !== file)
        throw new Error(`Multiple test files for ${id}`);
      ids.set(id, file);
    }
  }
  return ids;
}

export function buildCoverage(root: string): CoverageReport {
  const testIds = scanTestIds(root);
  const specs: CanonicalSpec[] = [];
  const invalidSpecs: CoverageReport['invalidSpecs'] = [];
  for (const f of listFiles(path.join(root, 'specs'), '.md')) {
    try {
      specs.push(parseSpec(fs.readFileSync(f, 'utf8')));
    } catch (e) {
      invalidSpecs.push({ file: path.relative(root, f), error: (e as Error).message });
    }
  }
  const rows: CoverageRow[] = specs.map((s) => {
    const testFile = testIds.get(s.id);
    const state: CoverageRow['state'] = testFile
      ? 'automated'
      : s.automatable === 'no'
        ? 'not-automatable'
        : s.open_questions.length > 0
          ? 'needs-clarification'
          : 'not-automated';
    return { id: s.id, title: s.title, state, testFile };
  });
  const known = new Set(specs.map((s) => s.id));
  const orphanTests = [...testIds].filter(([id]) => !known.has(id)).map(([id, file]) => ({ id, file }));
  return { rows, orphanTests, invalidSpecs };
}

export function renderCoverage(r: CoverageReport): string {
  const count = (s: CoverageRow['state']) => r.rows.filter((x) => x.state === s).length;
  const total = r.rows.length || 1;
  const pct = Math.round((count('automated') / total) * 100);
  const out = [
    '# Automation coverage',
    '',
    `Automated: **${count('automated')}/${r.rows.length}** (${pct}%) | Needs clarification: ${count('needs-clarification')} | Not automated: ${count('not-automated')} | Not automatable: ${count('not-automatable')}`,
    '',
    '| ID | Title | State | Test file |',
    '|----|-------|-------|-----------|',
    ...r.rows.map((x) => `| ${x.id} | ${x.title} | ${x.state} | ${x.testFile ?? ''} |`),
  ];
  if (r.orphanTests.length)
    out.push('', '## Tests without a spec', ...r.orphanTests.map((o) => `- ${o.id} (${o.file})`));
  if (r.invalidSpecs.length)
    out.push('', '## Invalid specs', ...r.invalidSpecs.map((o) => `- ${o.file}: ${o.error}`));
  return out.join('\n') + '\n';
}

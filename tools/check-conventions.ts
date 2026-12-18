/** Mechanical convention gate (see AGENTS.md). Exit 1 on violations. */
import fs from 'node:fs';
import { checkSource } from './lib/conventions';
import { listFiles } from './lib/spec';

export function checkConventions(): boolean {
  const files = [...listFiles('src', '.ts'), ...listFiles('tests', '.ts')];
  const violations = files.flatMap((f) => checkSource(f.split('\\').join('/'), fs.readFileSync(f, 'utf8')));

  for (const v of violations) console.error(`${v.file}:${v.line}  [${v.rule}] ${v.message}`);
  console.log(`${files.length} file(s) scanned, ${violations.length} violation(s).`);
  return violations.length === 0;
}

if (require.main === module) process.exitCode = checkConventions() ? 0 : 1;

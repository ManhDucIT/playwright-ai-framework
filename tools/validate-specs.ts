/** Validates every specs/**\/*.md against the canonical schema. Exit 1 on any error. */
import fs from 'node:fs';
import path from 'node:path';
import { caseTime } from './lib/case-time';
import { listFiles, parseSpec } from './lib/spec';

export function validateSpecs(args: string[] = []): boolean {
  const [flag, id] = args;
  let finished = false;
  let errors = 0;
  const seen = new Map<string, string>();
  const files = listFiles('specs', '.md');

  for (const f of files) {
    try {
      const spec = parseSpec(fs.readFileSync(f, 'utf8'));
      if (!path.basename(f).startsWith(spec.id))
        throw new Error(`file name must start with the id "${spec.id}"`);
      if (seen.has(spec.id)) throw new Error(`duplicate id ${spec.id} (also in ${seen.get(spec.id)})`);
      seen.set(spec.id, f);
      if (spec.id === id && spec.status === 'automated' && spec.automated_in) finished = true;
      if (spec.steps.length === 0) throw new Error('no steps');
      if (spec.status !== 'draft' && spec.open_questions.length > 0)
        throw new Error(`status is "${spec.status}" but open_questions is not empty: resolve them first`);
    } catch (e) {
      errors++;
      console.error(`x ${f}: ${(e as Error).message}`);
    }
  }
  if (!errors && flag === '--finish') {
    if (!finished) {
      console.error('Expected an automated case ID with automated_in for --finish.');
      errors++;
    } else caseTime(id, 'finish');
  }
  console.log(`${files.length} spec(s) checked, ${errors} error(s).`);
  return errors === 0;
}

if (require.main === module) process.exitCode = validateSpecs(process.argv.slice(2)) ? 0 : 1;

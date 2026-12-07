import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { manualCaseTemplate, requireManualCasePath } from './lib/txt-parser';

try {
  const args = process.argv.slice(2);
  const name = args[0] ?? 'manual-case.txt';
  if (args.length > 1 || path.basename(name) !== name || !name.trim() || name.startsWith('-')) {
    throw new Error('Usage: npm run case:template -- [filename] (e.g. login.txt)');
  }
  const file = requireManualCasePath(path.join('manual-cases', path.extname(name) ? name : `${name}.txt`));
  const directory = path.dirname(file);
  fs.mkdirSync(directory, { recursive: true });
  if (fs.realpathSync(directory) !== path.join(fs.realpathSync(process.cwd()), 'manual-cases')) {
    throw new Error('The manual-cases directory must be inside the project.');
  }
  fs.writeFileSync(file, manualCaseTemplate, { flag: 'wx' });
  const relative = path.relative(process.cwd(), file);
  console.log(`Created ${relative}. Fill in the template, then run ingest:txt with that path.`);
} catch (error) {
  const err = error as NodeJS.ErrnoException;
  console.error(
    err.code === 'EEXIST' ? `File already exists: ${err.path}. Choose a different name.` : err.message,
  );
  process.exitCode = 1;
}

import fs from 'node:fs';
import path from 'node:path';
import { requireManualCaseLocation } from './lib/txt-parser';
import { featureSources, resolveFeature } from './lib/feature-sources';
import { featureDraft, validateCaseText, validateDraft } from './lib/feature-draft';

function writeCase(file: string, txt: string): boolean {
  const stage = fs.mkdtempSync(path.join(path.dirname(file), '.new-case-'));
  const stagedFile = path.join(stage, 'case');
  try {
    fs.writeFileSync(stagedFile, txt + '\n');
    try {
      fs.linkSync(stagedFile, file);
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      return false;
    }
  } finally {
    fs.rmSync(stage, { recursive: true });
  }
}

function main(): void {
  const [command, url, ...rest] = process.argv.slice(2);
  if (!url || rest.length || !['resolve', 'validate', 'publish'].includes(command)) {
    throw new Error('Usage: npm run feature -- <resolve|validate|publish> <feature-url>');
  }
  if (!fs.existsSync('feature-sources.json')) {
    throw new Error(
      'Create feature-sources.json using feature-sources.example.json and docs/FEATURE-DRAFTS.md.',
    );
  }
  const config = featureSources.parse(JSON.parse(fs.readFileSync('feature-sources.json', 'utf8')));
  const result = resolveFeature(config, url);
  if (command === 'resolve') {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  const draft = featureDraft.parse(JSON.parse(fs.readFileSync(result.dossier, 'utf8')));
  if (resolveFeature(config, draft.feature).id !== result.id) {
    throw new Error('The dossier belongs to a different feature.');
  }
  validateDraft(draft, result.output, command === 'publish');
  if (command === 'validate') {
    console.log(
      `Validated ${result.dossier}. Open questions: ${draft.questions.filter((q) => !q.answerEvidence).length}.`,
    );
    return;
  }
  requireManualCaseLocation(result.output);
  const files = draft.cases.map((scenario) => ({
    ...scenario,
    file: requireManualCaseLocation(path.join(result.output, scenario.id + '.txt')),
  }));
  // Verify retained cases first so a known mismatch leaves the rest of the suite untouched.
  for (const { file, txt, steps } of files) {
    if (fs.existsSync(file)) {
      const existing = fs.readFileSync(file, 'utf8');
      validateCaseText(existing, file, steps.length);
      if (existing.trim() !== txt)
        throw new Error(`Review and reconcile the dossier with the existing case ${file} before publishing.`);
    }
  }
  fs.mkdirSync(result.output, { recursive: true });
  for (const { file, txt } of files) {
    const created = writeCase(file, txt);
    if (!created && fs.readFileSync(requireManualCaseLocation(file), 'utf8').trim() !== txt) {
      throw new Error(`Case changed during publish. Review and reconcile ${file} before retrying.`);
    }
    console.log(`${created ? 'Created' : 'Retained'} ${path.relative(process.cwd(), file)}`);
  }
}

try {
  main();
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}

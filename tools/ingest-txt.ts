/** Convert local .txt cases into canonical specs, preserving their feature folders. */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ID_PATTERN, findSpecFile, listFiles, parseSpec, writeSpec } from './lib/spec';
import {
  generatedCaseId,
  parseTxtCases,
  rawToSpec,
  requireManualCaseLocation,
  requireManualCasePath,
} from './lib/txt-parser';

const manualRoot = path.resolve('manual-cases');
const output = 'specs/local';

function listInputFiles(input: string): string[] {
  const absolute = requireManualCaseLocation(input);
  if (absolute === manualRoot || fs.statSync(absolute, { throwIfNoEntry: false })?.isDirectory()) {
    return listFiles(absolute, '.txt');
  }
  const file = requireManualCasePath(input);
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`Manual case file not found: ${input}`);
  }
  return [file];
}

function main(): void {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { check: { type: 'boolean' }, force: { type: 'boolean' } },
  });
  const files = [...new Set((positionals.length ? positionals : ['manual-cases']).flatMap(listInputFiles))];
  if (!files.length) throw new Error('No .txt files found in the selected manual-cases paths.');

  // Validate every path before reading cases or writing specs.
  const sources = files.map((file) => {
    const source = path.relative(process.cwd(), file).split(path.sep).join('/');
    requireManualCasePath(source);
    requireManualCaseLocation(file);
    const subdirectory = path.relative(manualRoot, path.dirname(file)) || undefined;
    return { file, source, subdirectory };
  });
  const specsById = new Map<string, { source: string }>();
  const legacySpecs = listFiles(output, '.md')
    .map((file) => parseSpec(fs.readFileSync(file, 'utf8')))
    .filter(({ source_ref }) => source_ref?.startsWith('manual-cases/local/') && !fs.existsSync(source_ref));

  const imports = sources.flatMap(({ file, source, subdirectory }) => {
    const cases = parseTxtCases(fs.readFileSync(file, 'utf8'));
    if (!cases.length) throw new Error(`${source}: no cases found. Start each case with "# [ID:] Title".`);
    return cases.map((raw, index) => {
      const spec = rawToSpec(raw, source, index);
      if (!raw.id && !findSpecFile(output, spec.id)) {
        const oldId = generatedCaseId(source, index, false);
        const older = findSpecFile(output, oldId);
        const olderSpec = older && parseSpec(fs.readFileSync(older, 'utf8'));
        const matches = legacySpecs.filter(
          ({ id, source_ref }) =>
            source_ref &&
            !subdirectory &&
            path.basename(source_ref) === path.basename(source) &&
            (id === oldId || id === generatedCaseId(source_ref, index)),
        );
        if (matches.length > 1)
          throw new Error(`Multiple old cases match ${source}. Put the original ID in its title.`);
        if (matches[0]) spec.id = matches[0].id;
        else if (olderSpec && olderSpec.source_ref === source) spec.id = oldId;
      }
      if (!ID_PATTERN.test(spec.id)) throw new Error(`Invalid case ID ${spec.id} in ${source}`);
      const previous = specsById.get(spec.id);
      if (previous) throw new Error(`Duplicate case ID ${spec.id}: ${previous.source} and ${source}`);
      specsById.set(spec.id, { source });

      const existingFile = findSpecFile(output, spec.id);
      const existing = existingFile && parseSpec(fs.readFileSync(existingFile, 'utf8'));
      if (
        !values.force &&
        existing &&
        existing.source_ref &&
        existing.source_ref !== source &&
        fs.existsSync(existing.source_ref)
      ) {
        throw new Error(
          `Case ID ${spec.id} already belongs to ${existing.source_ref}. Use a unique ID in ${source}.`,
        );
      }
      return { spec, subdirectory };
    });
  });

  if (values.check) {
    for (const { spec } of imports) {
      console.log(`${spec.id}: ${spec.open_questions.length} open question(s)`);
      for (const question of spec.open_questions) console.log(`- ${question}`);
    }
    return;
  }

  let written = 0;
  let skipped = 0;
  for (const { spec, subdirectory } of imports) {
    const result = writeSpec(output, spec, values.force, subdirectory);
    if (result.result === 'written') {
      written++;
      const flag = spec.open_questions.length ? `  (${spec.open_questions.length} open question(s))` : '';
      console.log(`+ ${spec.id}  -> ${result.file}${flag}`);
      for (const question of spec.open_questions) console.log(`- ${question}`);
    } else {
      skipped++;
      console.log(`= ${spec.id}  kept (already reviewed/automated): ${result.file}`);
    }
  }
  console.log(`\nDone: ${written} written, ${skipped} kept. Next: run "analyze".`);
}

try {
  main();
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}

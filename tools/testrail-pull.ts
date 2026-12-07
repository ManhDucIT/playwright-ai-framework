/**
 * Pull manual cases from TestRail into specs/testrail/*.md (read-only against TestRail).
 *   npm run testrail:pull -- --project 1 --suite 2
 *   npm run testrail:pull -- --project 1 --section 45
 *   npm run testrail:pull -- --case C1234
 * Project/suite default to TESTRAIL_PROJECT_ID / TESTRAIL_SUITE_ID from .env.
 */
import { parseArgs } from 'node:util';
import { env, requireTestRail } from '../src/core/env';
import { writeSpec } from './lib/spec';
import { TestRailClient, type TestRailCase } from './lib/testrail-client';
import { caseToSpec } from './lib/testrail-mapper';

const { values } = parseArgs({
  options: {
    project: { type: 'string' },
    suite: { type: 'string' },
    section: { type: 'string' },
    case: { type: 'string' },
    out: { type: 'string', default: 'specs/testrail' },
    force: { type: 'boolean', default: false },
  },
});

async function main(): Promise<void> {
  const cfg = requireTestRail();
  const client = new TestRailClient(cfg);
  const projectId = Number(values.project ?? env.TESTRAIL_PROJECT_ID);
  const suiteId = values.suite ? Number(values.suite) : env.TESTRAIL_SUITE_ID;

  let cases: TestRailCase[];
  if (values.case) {
    cases = [await client.getCase(Number(values.case.replace(/^C/i, '')))];
  } else {
    if (!projectId) throw new Error('Provide --project <id> or set TESTRAIL_PROJECT_ID.');
    cases = await client.getCases(projectId, {
      suiteId,
      sectionId: values.section ? Number(values.section) : undefined,
    });
  }

  const sections = new Map<number, Awaited<ReturnType<TestRailClient['getSections']>>[number]>();
  if (projectId) {
    for (const s of await client.getSections(projectId, suiteId).catch(() => [])) sections.set(s.id, s);
  }

  let written = 0;
  let kept = 0;
  for (const c of cases) {
    const spec = caseToSpec(c, cfg.url, sections.get(c.section_id));
    const r = writeSpec(values.out as string, spec, values.force);
    if (r.result === 'written') written++;
    else kept++;
    console.log(`${r.result === 'written' ? '+' : '='} ${spec.id} ${spec.title}`);
  }
  console.log(
    `\n${cases.length} case(s): ${written} written, ${kept} kept (already reviewed/automated). Use --force to overwrite.`,
  );
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});

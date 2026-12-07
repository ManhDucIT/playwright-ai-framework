/**
 * Push Playwright results to TestRail. Only tests whose title carries a numeric TestRail ID ([C1234]) are sent.
 *   npm run testrail:push -- --run-id 77
 *   npm run testrail:push -- --create-run --name "Nightly" --suite 2
 *   npm run testrail:push -- --dry-run
 */
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { env, requireTestRail } from '../src/core/env';
import { collectResults, type PlaywrightJsonReport } from './lib/results';
import { TestRailClient } from './lib/testrail-client';

const { values } = parseArgs({
  options: {
    report: { type: 'string', default: 'reports/results.json' },
    'run-id': { type: 'string' },
    'create-run': { type: 'boolean', default: false },
    name: { type: 'string', default: `Automated run ${new Date().toISOString()}` },
    suite: { type: 'string' },
    project: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
  },
});

async function main(): Promise<void> {
  const reportPath = values.report as string;
  if (!fs.existsSync(reportPath)) throw new Error(`Report not found: ${reportPath}. Run the tests first.`);
  const { results, ignored } = collectResults(
    JSON.parse(fs.readFileSync(reportPath, 'utf8')) as PlaywrightJsonReport,
  );

  if (ignored.length) console.log(`Not pushed (non-TestRail IDs): ${ignored.join(', ')}`);
  if (results.length === 0) {
    console.log('No results with TestRail IDs (e.g. [C1234]) found. Nothing to push.');
    return;
  }
  console.table(
    results.map((r) => ({
      case: `C${r.case_id}`,
      status: r.status_id === 1 ? 'passed' : 'failed',
      elapsed: r.elapsed,
    })),
  );
  if (values['dry-run']) return console.log('Dry run: nothing sent.');

  const client = new TestRailClient(requireTestRail());
  let runId = Number(values['run-id'] ?? env.TESTRAIL_RUN_ID);
  if (values['create-run']) {
    const projectId = Number(values.project ?? env.TESTRAIL_PROJECT_ID);
    if (!projectId) throw new Error('--create-run needs --project or TESTRAIL_PROJECT_ID.');
    const suiteId = values.suite ? Number(values.suite) : env.TESTRAIL_SUITE_ID;
    const run = await client.addRun(projectId, {
      name: values.name as string,
      suiteId,
      caseIds: results.map((r) => r.case_id),
    });
    runId = run.id;
    console.log(`Created run ${run.id}: ${run.url}`);
  }
  if (!runId) throw new Error('Provide --run-id, TESTRAIL_RUN_ID or --create-run.');
  await client.addResultsForCases(runId, results);
  console.log(`Pushed ${results.length} result(s) to run ${runId}.`);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});

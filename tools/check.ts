import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { checkConventions } from './check-conventions';
import { validateSpecs } from './validate-specs';
import { caseTime, recordScriptWrite } from './lib/case-time';
import { publishReports } from './lib/report-table';
import type { RunReport } from './lib/run-report';
import { checkRepeats, verificationPlan } from './lib/verification';

function run(label: string, args: string[], env = process.env): Promise<boolean> {
  const start = performance.now();
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: 'inherit', env });
    child.on('error', reject);
    child.on('close', (code) => {
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      console.log(`[check] ${label} ${code === 0 ? 'passed' : 'failed'} (${seconds}s)`);
      resolve(code === 0);
    });
  });
}

async function verify(plan: ReturnType<typeof verificationPlan>): Promise<boolean> {
  const { ids, project, setup, args } = plan;
  const cli = require.resolve('@playwright/test/cli');
  const root = path.join('reports', 'verification', ids.length === 1 ? ids[0] : 'batch');
  fs.mkdirSync(root, { recursive: true });
  // Each invocation keeps its own artifacts so a fix cannot overwrite failure evidence.
  const dir = fs.mkdtempSync(path.join(root, 'run-'));
  if (setup) {
    const ready = await run('auth:prepare', [
      cli,
      'test',
      '--project=setup',
      '--workers=1',
      '--retries=0',
      '--output',
      path.join(dir, 'setup'),
      ...setup,
    ]);
    if (!ready) return false;
  }
  const passed = await run(
    ids.join(', '),
    [cli, 'test', ...args, '--output', path.join(dir, 'test-results')],
    {
      ...process.env,
      PLAYWRIGHT_EVIDENCE: 'full',
      PLAYWRIGHT_RUN_REPORT_DIR: dir,
      PLAYWRIGHT_JSON_OUTPUT_FILE: path.join(dir, 'results.json'),
      PLAYWRIGHT_JUNIT_OUTPUT_FILE: path.join(dir, 'junit.xml'),
    },
  );
  const filename = path.join(dir, 'runs.json');
  if (!fs.existsSync(filename)) throw new Error(`No run data in ${dir}`);
  const { runs } = JSON.parse(fs.readFileSync(filename, 'utf8')) as RunReport;
  const byId = new Map(ids.map((id) => [id, { runs: [] } as RunReport]));
  for (const run of runs) {
    const report = byId.get(run.caseId);
    if (!report) throw new Error(`Unexpected test in ${dir}: ${run.file}`);
    report.runs.push(run);
  }
  // Write per-ID snapshots for report:table and render directly from the current attempts.
  for (const [id, report] of byId) {
    if (!report.runs.length) continue;
    const target = path.join('reports', 'verification', id);
    fs.mkdirSync(target, { recursive: true });
    fs.writeFileSync(path.join(target, 'runs.json'), JSON.stringify(report));
  }
  if (runs.length) publishReports([...byId.values()]);
  if (!passed) return false;
  for (const [id, report] of byId) checkRepeats(report.runs, id, project);
  if (project !== 'api') {
    for (const run of runs) {
      const screenshots = run.attachments?.filter(
        (a) => a.contentType === 'image/png' && fs.existsSync(a.file),
      );
      if (!screenshots?.length)
        throw new Error(`Missing screenshot evidence for ${run.caseId} repeat ${run.repeat + 1}`);
      console.log(`[evidence] ${run.caseId} ${run.repeat + 1}: ${screenshots.map((a) => a.name).join(', ')}`);
    }
  }
  return true;
}

async function main(): Promise<void> {
  const [flag, ...args] = process.argv.slice(2);
  if (flag && flag !== '--case') throw new Error('Usage: npm run check [-- --case <ID> [setup files...]]');
  const firstSetup = args.findIndex((arg) => arg.endsWith('.setup.ts'));
  const count = firstSetup < 0 ? args.length : firstSetup;
  const plan = flag ? verificationPlan(args.slice(0, count), args.slice(count)) : undefined;
  if (plan) {
    for (const [id, script] of plan.tests) {
      recordScriptWrite(id, script);
      caseTime(id, 'checking', Math.floor(performance.timeOrigin));
    }
  }
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Use npm run check.');
  // Keep npm scripts as the single source of compiler and ESLint options.
  // The unit project has its own output directory and can run while the gates finish.
  const unitTests = run('test:unit', [
    require.resolve('@playwright/test/cli'),
    'test',
    '--project=unit',
    ...(plan ? ['--reporter=dot'] : []),
  ]);
  const gates = Promise.all([
    run('typecheck', [npm, 'run', '--silent', 'typecheck']),
    run('lint', [npm, 'run', '--silent', 'lint']),
    run('ai:check', ['tools/ai-sync.mjs', '--check']),
    checkConventions(),
    validateSpecs(),
  ]);
  const [unit, verified] = await Promise.all([
    unitTests,
    gates.then((results) => {
      if (!results.every(Boolean)) return false;
      return plan ? verify(plan) : true;
    }),
  ]);
  if (!unit || !verified) process.exitCode = 1;
  else if (plan) for (const id of plan.ids) caseTime(id, 'verify');
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { caseTime } from './lib/case-time';
import { writeReportTable } from './lib/report-table';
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
  const { id, project, setup, args } = plan;
  const cli = require.resolve('@playwright/test/cli');
  const root = path.join('reports', 'verification', id);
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
  const passed = await run(id, [cli, 'test', ...args, '--output', path.join(dir, 'test-results')], {
    ...process.env,
    PLAYWRIGHT_EVIDENCE: 'full',
    PLAYWRIGHT_RUN_REPORT_DIR: dir,
    PLAYWRIGHT_JSON_OUTPUT_FILE: path.join(dir, 'results.json'),
    PLAYWRIGHT_JUNIT_OUTPUT_FILE: path.join(dir, 'junit.xml'),
  });
  const filename = path.join(dir, 'runs.json');
  if (!fs.existsSync(filename)) throw new Error(`No run data in ${dir}`);
  const { runs } = JSON.parse(fs.readFileSync(filename, 'utf8')) as RunReport;
  if (runs.some((run) => run.caseId === id)) {
    fs.copyFileSync(filename, path.join(root, 'runs.json'));
    writeReportTable([id]);
  }
  if (!passed) return false;
  checkRepeats(runs, id, project);
  if (project !== 'api') {
    for (const run of runs) {
      const screenshots = run.attachments?.filter(
        (a) => a.contentType === 'image/png' && fs.existsSync(a.file),
      );
      if (!screenshots?.length)
        throw new Error(`Missing screenshot evidence for ${id} repeat ${run.repeat + 1}`);
      console.log(`[evidence] ${run.repeat + 1}: ${screenshots.map((a) => a.name).join(', ')}`);
    }
  }
  return true;
}

async function main(): Promise<void> {
  const [flag, id, ...setup] = process.argv.slice(2);
  if (flag && flag !== '--case') throw new Error('Usage: npm run check [-- --case <ID> [setup files...]]');
  const plan = flag ? verificationPlan(id, setup) : undefined;
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Use npm run check.');
  const check = (script: string) =>
    run(script, [
      npm,
      'run',
      '--silent',
      script,
      ...(plan && script === 'test:unit' ? ['--', '--reporter=dot'] : []),
    ]);
  // Unit tests use their own output directory. Application runs wait for the static gates.
  const gates = Promise.all(['typecheck', 'lint', 'conventions', 'specs:validate', 'ai:check'].map(check));
  const [unit, verified] = await Promise.all([
    check('test:unit'),
    gates.then((results) => {
      if (!results.every(Boolean)) return false;
      return plan ? verify(plan) : true;
    }),
  ]);
  if (!unit || !verified) process.exitCode = 1;
  else if (plan) caseTime(plan.id, 'verify');
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});

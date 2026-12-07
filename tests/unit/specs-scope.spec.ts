import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { generatedCaseId } from '../../tools/lib/txt-parser';
import { type CanonicalSpec, parseSpec, renderSpec } from '../../tools/lib/spec';

const projectRoot = process.cwd();
const testEnv = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => key !== 'UI_BASE_URL' && !key.startsWith('UI_BASE_URL_')),
);

function runTool(cwd: string, tool: string, ...args: string[]) {
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      pathToFileURL(require.resolve('tsx')).href,
      path.join(projectRoot, 'tools', `${tool}.ts`),
      ...args,
    ],
    { cwd, encoding: 'utf8', env: testEnv },
  );
  if (result.error) throw result.error;
  return { status: result.status, stdout: result.stdout, text: `${result.stdout}${result.stderr}` };
}

function save(cwd: string, filename: string, content: string): void {
  const file = path.join(cwd, filename);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

const example: CanonicalSpec = {
  id: 'TC-AUTH-001',
  source: 'local',
  title: 'Sign in',
  type: 'ui',
  automatable: 'yes',
  analysis_status: 'ready',
  priority: 'medium',
  tags: [],
  status: 'draft',
  open_questions: [],
  preconditions: [],
  steps: [{ action: 'Submit valid credentials', expected: 'Dashboard is shown' }],
  notes: [],
};

test('ingest imports flat local files, assigns IDs, and deduplicates overlapping input selectors', ({}, info) => {
  const cwd = info.outputPath('workspace');
  const login = 'manual-cases/login.txt';
  const reset = 'manual-cases/reset.txt';
  const steps = '\nSteps:\n1. Submit => Confirmed\n';
  save(cwd, login, `# TC-LOGIN-001: Local login${steps}`);
  save(cwd, reset, `# Reset password${steps}`);
  expect(runTool(cwd, 'ingest-txt', 'manual-cases', login).status).toBe(0);
  const directory = path.join(cwd, 'specs/local');
  expect(fs.readdirSync(directory)).toHaveLength(2);
  const spec = parseSpec(fs.readFileSync(path.join(directory, 'TC-LOGIN-001-local-login.md'), 'utf8'));
  expect(spec).toMatchObject({ source: 'local', source_ref: login, id: 'TC-LOGIN-001' });
  expect(fs.readdirSync(directory).some((name) => name.startsWith(generatedCaseId(reset, 0)))).toBe(true);
  expect(fs.existsSync(path.join(cwd, 'specs/testrail'))).toBe(false);
});

test('ingest rejects nested and external files before writing any spec', ({}, info) => {
  const cwd = info.outputPath('workspace');
  const allowed = 'manual-cases/login.txt';
  const nested = 'manual-cases/local/Auth/login.txt';
  const external = 'external/login.txt';
  const steps = '\nSteps:\n1. Submit => Confirmed\n';
  save(cwd, allowed, `# TC-LOGIN-001: Local login${steps}`);
  save(cwd, nested, `# TC-LOGIN-002: Nested login${steps}`);
  save(cwd, external, `# TC-LOGIN-003: External login${steps}`);
  for (const args of [[], [allowed, nested], [path.dirname(nested)], [external]]) {
    const result = runTool(cwd, 'ingest-txt', ...args);
    expect(result.status).toBe(1);
    expect(result.text).toContain(`Invalid manual case path "${args.at(-1) ?? nested}"`);
    expect(fs.existsSync(path.join(cwd, 'specs'))).toBe(false);
  }
  expect(runTool(cwd, 'ingest-txt', allowed).status).toBe(0);
});

test('ingest rejects TestRail IDs and duplicate local IDs before writing', ({}, info) => {
  const cwd = info.outputPath('workspace');
  const steps = '\nSteps:\n1. Submit => Confirmed\n';
  save(cwd, 'manual-cases/a.txt', `# TC-LOGIN-001: Local login${steps}`);
  save(cwd, 'manual-cases/b.txt', `# C1234: TestRail case${steps}`);
  const testrail = runTool(cwd, 'ingest-txt');
  expect(testrail.status).toBe(1);
  expect(testrail.text).toContain('Use testrail:pull for TestRail cases');
  expect(fs.existsSync(path.join(cwd, 'specs'))).toBe(false);
  save(cwd, 'manual-cases/b.txt', `# TC-LOGIN-001: Another local login${steps}`);
  const duplicate = runTool(cwd, 'ingest-txt');
  expect(duplicate.status).toBe(1);
  expect(duplicate.text).toContain('Duplicate case ID TC-LOGIN-001');
  expect(fs.existsSync(path.join(cwd, 'specs'))).toBe(false);
});

test('ingest reuses the generated ID for a flattened legacy case and preserves reviewed specs', ({}, info) => {
  const cwd = info.outputPath('workspace');
  const oldSource = 'manual-cases/local/Auth/Sign in/login.txt';
  const source = 'manual-cases/login.txt';
  const id = generatedCaseId(oldSource, 0);
  const legacy = `specs/local/Auth/Sign in/${id}-sign-in.md`;
  save(cwd, source, '# Sign in\nSteps:\n1. Submit => Dashboard is shown\n');
  save(cwd, legacy, renderSpec({ ...example, id, source_ref: oldSource }));
  const reviewed = 'specs/local/Auth/TC-AUTH-002-log-out.md';
  const reviewedContent = renderSpec({ ...example, id: 'TC-AUTH-002', status: 'reviewed' });
  save(cwd, reviewed, reviewedContent);
  save(cwd, 'manual-cases/logout.txt', '# TC-AUTH-002: Log out\nSteps:\n1. Log out => Login is shown\n');
  expect(runTool(cwd, 'ingest-txt').status).toBe(0);
  expect(parseSpec(fs.readFileSync(path.join(cwd, legacy), 'utf8'))).toMatchObject({
    id,
    source_ref: source,
  });
  expect(fs.existsSync(path.join(cwd, `specs/local/${generatedCaseId(source, 0)}-sign-in.md`))).toBe(false);
  expect(fs.readFileSync(path.join(cwd, reviewed), 'utf8')).toBe(reviewedContent);
});

test('case template creates flat input, protects existing files, and supports a dry validation', ({}, info) => {
  const cwd = info.outputPath('workspace');
  fs.mkdirSync(cwd, { recursive: true });
  const input = 'manual-cases/login.txt';
  expect(runTool(cwd, 'case-template', 'login').status).toBe(0);
  const generated = fs.readFileSync(path.join(cwd, input), 'utf8');
  expect(generated).toBe(`# <ID : Title>
Type: <ui | api | hybrid>
Priority: <critical | highest | high | medium | low | lowest | blank>
Tags: <tags separated by comma | blank>
UI Sites: <name of sites in case multi-sites testing | blank>
Preconditions:
Steps:
1. <Action> => <Expected result>
`);
  expect(runTool(cwd, 'case-template', 'login.txt').text).toContain('File already exists');
  expect(runTool(cwd, 'case-template', 'nested/login.txt').status).toBe(1);
  expect(runTool(cwd, 'ingest-txt', input).text).toContain('Unfilled template');
  save(
    cwd,
    input,
    generated
      .replace('<ID : Title>', 'TC-LOGIN-001: Sign in')
      .replace('<ui | api | hybrid>', 'ui')
      .replace('<Action>', 'Submit')
      .replace('<Expected result>', 'Dashboard is shown'),
  );
  const check = runTool(cwd, 'ingest-txt', '--check', input);
  expect(check.status).toBe(0);
  expect(check.text).toContain('0 open question(s)');
  expect(fs.existsSync(path.join(cwd, 'specs'))).toBe(false);
  expect(runTool(cwd, 'ingest-txt', input).status).toBe(0);
  const spec = parseSpec(fs.readFileSync(path.join(cwd, 'specs/local/TC-LOGIN-001-sign-in.md'), 'utf8'));
  expect(spec.priority).toBe('medium');
  expect(spec.tags).toEqual([]);
  expect(spec.ui_sites).toBeUndefined();
});

test('scope selection discovers descendant local and TestRail specs and blocks a mixed-readiness batch', ({}, info) => {
  const cwd = info.outputPath('workspace');
  const local = 'specs/local/Auth/Login/Valid/TC-AUTH-001-sign-in.md';
  const missingAnalysis = 'specs/local/Auth/Login/Invalid/TC-AUTH-002-error.md';
  const openQuestions = 'specs/local/Auth/Signup/TC-AUTH-003-signup.md';
  const testrail = 'specs/testrail/Orders/Checkout/Payment/C1234-pay.md';
  save(cwd, local, renderSpec(example));
  save(cwd, missingAnalysis, renderSpec({ ...example, id: 'TC-AUTH-002', analysis_status: undefined }));
  save(cwd, openQuestions, renderSpec({ ...example, id: 'TC-AUTH-003', open_questions: ['Which role?'] }));
  save(cwd, testrail, renderSpec({ ...example, id: 'C1234', source: 'testrail' }));

  const localScope = runTool(cwd, 'specs-scope', 'analyze', 'specs/local/Auth/Login/');
  expect(localScope.status).toBe(0);
  expect(localScope.text).toContain(local);
  expect(localScope.text).toContain(missingAnalysis);
  expect(localScope.text).not.toContain(openQuestions);
  expect(runTool(cwd, 'specs-scope', 'analyze', 'specs/testrail/Orders/').text).toContain(testrail);

  const batch = runTool(cwd, 'specs-scope', 'automate', 'specs/local/Auth/');
  expect(batch.status).toBe(1);
  expect(batch.text).toContain('No passing analysis recorded');
  expect(batch.text).toContain('Which role?');
  expect(batch.text).toContain('$analyze TC-AUTH-002');
  expect(batch.text).toContain('$analyze TC-AUTH-003');
  expect(batch.text).toContain('Automation did not start for any case');
  expect(fs.readFileSync(path.join(cwd, local), 'utf8')).toBe(renderSpec(example));
  expect(runTool(cwd, 'specs-scope', 'automate', 'specs/local/Auth/Login/Valid/').status).toBe(0);
  expect(runTool(cwd, 'specs-scope', 'automate', 'TC-AUTH-001', 'C1234').status).toBe(0);
  expect(runTool(cwd, 'specs-scope', 'analyze', 'all').text).toContain(testrail);
  expect(runTool(cwd, 'specs-scope', 'automate', 'all').status).toBe(1);
});

test('automation preflight mirrors spec paths across UI, API, and hybrid suites', ({}, info) => {
  const cwd = info.outputPath('workspace');
  save(cwd, 'specs/local/Auth/Login/Valid/TC-AUTH-001-sign-in.md', renderSpec(example));
  save(
    cwd,
    'specs/testrail/Orders/Checkout/Payment/C1234-pay.md',
    renderSpec({ ...example, id: 'C1234', type: 'api', source: 'testrail' }),
  );
  save(
    cwd,
    'specs/local/Orders/Checkout/TC-AUTH-002-pay.md',
    renderSpec({ ...example, id: 'TC-AUTH-002', type: 'hybrid', source: 'explore' }),
  );

  const result = runTool(cwd, 'specs-scope', 'automate', 'TC-AUTH-001', 'C1234', 'TC-AUTH-002');
  expect(result.status).toBe(0);
  expect(result.text).toContain('tests/ui/local/Auth/Login/Valid/TC-AUTH-001-sign-in');
  expect(result.text).toContain('tests/api/testrail/Orders/Checkout/Payment/C1234-pay');
  expect(result.text).toContain('tests/e2e/local/Orders/Checkout/TC-AUTH-002-pay');
  expect(fs.existsSync(path.join(cwd, 'tests'))).toBe(false);
});

test('named UI sites survive ingest and use URLs from the environment', ({}, info) => {
  const cwd = info.outputPath('workspace');
  const input = 'manual-cases/orders-sync.txt';
  save(
    cwd,
    input,
    '# TC-SYNC-001: Verify order sync\nType: ui\nUI Sites: backoffice, portal\nSteps:\n1. Find the order => It is listed.\n',
  );
  expect(runTool(cwd, 'ingest-txt', input).status).toBe(0);
  const file = 'specs/local/TC-SYNC-001-verify-order-sync.md';
  const spec = parseSpec(fs.readFileSync(path.join(cwd, file), 'utf8'));
  expect(spec.ui_sites).toEqual(['backoffice', 'portal']);
  save(cwd, file, renderSpec({ ...spec, automatable: 'yes', analysis_status: 'ready' }));

  const backoffice = 'UI_BASE_URL_BACKOFFICE=https://backoffice.example.test\n';
  save(cwd, '.env', backoffice);
  const blocked = runTool(cwd, 'specs-scope', 'automate', 'TC-SYNC-001');
  expect(blocked.status).toBe(1);
  expect(blocked.text).toContain('Missing UI_BASE_URL_PORTAL');
  expect(blocked.text).not.toContain('$analyze TC-SYNC-001');

  save(
    cwd,
    '.env',
    backoffice +
      'UI_BASE_URL_PORTAL=https://portal.example.test\nUI_LOGIN_PORTAL_DEFAULT_PASSWORD=private-example\n',
  );
  const targets = runTool(cwd, 'ui-target', 'backoffice', 'portal');
  expect(targets.status).toBe(0);
  expect(targets.stdout.trim()).toBe(
    'backoffice\thttps://backoffice.example.test/\nportal\thttps://portal.example.test/',
  );
  const ready = runTool(cwd, 'specs-scope', 'automate', 'TC-SYNC-001');
  expect(ready.status).toBe(0);
  expect(ready.text).toContain('backoffice, portal');
});

test('the UI resolver and Playwright use the same default URL from .env', ({}, info) => {
  const cwd = info.outputPath('workspace');
  save(cwd, '.env', 'UI_BASE_URL=https://website.example.test\n');
  const resolved = runTool(cwd, 'ui-target');
  expect(resolved.status).toBe(0);
  expect(resolved.stdout.trim()).toBe('default\thttps://website.example.test/');

  const lookup = spawnSync(
    process.execPath,
    [
      '--import',
      pathToFileURL(require.resolve('tsx')).href,
      '-e',
      'console.log(require(process.argv[1]).requireBaseUrl("UI_BASE_URL"));',
      path.join(projectRoot, 'src/core/env.ts'),
    ],
    { cwd, encoding: 'utf8', env: testEnv },
  );
  expect(lookup.status, lookup.stderr).toBe(0);
  expect(lookup.stdout.trim()).toBe('https://website.example.test/');
});

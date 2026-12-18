import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '../../src/fixtures';
import {
  automationBlockers,
  detectOpenQuestions,
  renderSpec,
  type CanonicalSpec,
} from '../../tools/lib/spec';
import { checkRepeats, verificationPlan } from '../../tools/lib/verification';

const spec: CanonicalSpec = {
  id: 'C12',
  title: 'Check order',
  type: 'ui',
  source: 'testrail',
  priority: 'medium',
  tags: [],
  analysis_status: 'ready',
  status: 'reviewed',
  automatable: 'yes',
  open_questions: [],
  steps: [{ action: 'Open order', expected: 'Order is visible' }],
  preconditions: [],
  notes: [],
};

function save(root: string, file: string, content: string) {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

test('groups missing expectations and still blocks every unresolved step', () => {
  const steps = [{ action: 'Open', expected: '' }, ...spec.steps, { action: 'Save', expected: ' ' }];
  expect(detectOpenQuestions(steps)).toEqual(['Steps 1, 3 have no expected result: what must be verified?']);
  expect(automationBlockers({ ...spec, steps })).toEqual(detectOpenQuestions(steps));
  expect(automationBlockers({ ...spec, automatable: 'partial' })).toContain(
    'Partial automation scope is missing',
  );
  expect(automationBlockers(spec)).toEqual([]);
});

test('a draft or unresolved case stops verification before test selection', ({}, info) => {
  const root = info.outputPath('draft');
  const file = 'specs/testrail/C12-order.md';
  save(root, file, renderSpec({ ...spec, status: 'draft' }));
  expect(() => verificationPlan('C12', [], root)).toThrow(/Review the spec/);
  save(root, file, renderSpec({ ...spec, open_questions: ['Which role?'] }));
  expect(() => verificationPlan('C12', [], root)).toThrow(/Which role/);
});

test('verification matches literal paths and bracketed IDs and rejects duplicate implementations', ({}, info) => {
  const root = info.outputPath('api');
  save(root, 'specs/testrail/C12-order.md', renderSpec({ ...spec, type: 'api' }));
  const file = 'tests/api/testrail/Orders (new)/C12-order.spec.ts';
  const code = "test('[C12] Check order', meta('C12'), async () => {});";
  save(root, file, code);
  const { project, args, setup } = verificationPlan('C12', [], root);
  expect(project).toBe('api');
  expect(setup).toBeUndefined();
  expect(args).toContain('--repeat-each=3');
  expect(args).toContain('--retries=0');
  expect(file).toMatch(new RegExp(args[0]));
  const grep = new RegExp(args[args.indexOf('--grep') + 1]);
  expect('[C12] Check order').toMatch(grep);
  expect('[C123] Other order').not.toMatch(grep);
  save(root, 'tests/api/other.spec.ts', code);
  expect(() => verificationPlan('C12', [], root)).toThrow(/Multiple test files/);
});

test('named site verification scopes setup and uses the matching auth project', ({}, info) => {
  const root = info.outputPath('auth');
  save(root, 'specs/testrail/C12-order.md', renderSpec({ ...spec, type: 'hybrid', ui_sites: ['portal'] }));
  save(
    root,
    'tests/e2e/testrail/C12-order.auth.spec.ts',
    "test('[C12] Check order', meta('C12'), async () => {});",
  );
  const setup = 'tests/setup/portal.setup.ts';
  save(root, setup, '');
  expect(() => verificationPlan('C12', [], root)).toThrow(/required site setup/);
  const plan = verificationPlan('C12', [setup], root);
  expect(plan.project).toBe('e2e-auth');
  expect(plan.args).toContain('--no-deps');
  expect(setup).toMatch(new RegExp(plan.setup![0]));
});

test('three distinct passes are required for each variant with no retries', () => {
  const runs = [2, 0, 1].map((repeat) => ({
    caseId: 'C12',
    project: 'api',
    file: 'api/order.spec.ts',
    title: 'Check order',
    testId: 'order',
    status: 'passed',
    retry: 0,
    resultIndex: 0,
    start: '',
    duration: 1,
    repeat,
  }));
  expect(() => checkRepeats(runs, 'C12', 'api')).not.toThrow();
  expect(() => checkRepeats(runs.slice(1), 'C12', 'api')).toThrow(/Incomplete/);
  expect(() => checkRepeats([...runs, { ...runs[0], title: 'Other variant' }], 'C12', 'api')).toThrow(
    /Incomplete/,
  );
  expect(() => checkRepeats([...runs, runs[0]], 'C12', 'api')).toThrow(/duplicate/);
  expect(() => checkRepeats([{ ...runs[0], status: 'skipped' }, ...runs.slice(1)], 'C12', 'api')).toThrow(
    /passing/,
  );
  expect(() => checkRepeats([{ ...runs[0], retry: 1 }, ...runs.slice(1)], 'C12', 'api')).toThrow(/retries/);
});

test('batch verification groups exact IDs and refuses mixed or unreviewed cases', ({}, info) => {
  const root = info.outputPath('batch');
  for (const id of ['C12', 'C123']) {
    save(root, `specs/testrail/${id}-order.md`, renderSpec({ ...spec, id }));
    save(
      root,
      `tests/ui/testrail/${id}-order.spec.ts`,
      `test('[${id}] Order', meta('${id}'), async () => {});`,
    );
  }
  const plan = verificationPlan(['C12', 'C123', 'C12'], [], root);
  expect(plan.ids).toEqual(['C12', 'C123']);
  const filter = new RegExp(plan.args[plan.args.indexOf('--grep') + 1]);
  expect('[C12] Order').toMatch(filter);
  expect('[C123] Order').toMatch(filter);
  expect('[C1234] Order').not.toMatch(filter);
  expect(plan.args).toContain('--repeat-each=3');
  expect(plan.args).toContain('--retries=0');
  save(root, 'specs/testrail/C44-order.md', renderSpec({ ...spec, id: 'C44', type: 'api' }));
  save(root, 'tests/api/testrail/C44-order.spec.ts', "test('[C44] Order', meta('C44'), async () => {});");
  expect(() => verificationPlan(['C12', 'C44'], [], root)).toThrow(/project/);
  save(root, 'specs/testrail/C123-order.md', renderSpec({ ...spec, id: 'C123', status: 'draft' }));
  expect(() => verificationPlan(plan.ids, [], root)).toThrow(/Review/);
});

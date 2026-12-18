import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, expect } from '../../src/fixtures';
import { renderSpec, type CanonicalSpec } from '../../tools/lib/spec';

const fixture = 'src/fixtures/index.ts';
const page = 'src/ui/pages/reading.page.ts';
const script = 'tests/ui/local/books/TC-READ-001-save.spec.ts';
const spec: CanonicalSpec = {
  id: 'TC-READ-001',
  source: 'local',
  title: 'Save a book',
  type: 'ui',
  priority: 'medium',
  tags: ['smoke'],
  status: 'reviewed',
  analysis_status: 'ready',
  automatable: 'yes',
  open_questions: [],
  preconditions: [],
  notes: [],
  steps: [
    { action: 'Open the list', expected: 'Heading "Reading list" is visible' },
    { action: 'Save the book', expected: 'Status is "1 saved book" and save is disabled' },
  ],
};
const mapping = {
  page: 'reading',
  path: '/',
  roles: { heading: ['heading', 'Reading list'], status: ['status'], saveButton: ['button', 'Save book'] },
  steps: [
    { checks: [['heading', 'visible']] },
    {
      click: 'saveButton',
      checks: [
        ['status', 'text', '1 saved book'],
        ['saveButton', 'disabled'],
      ],
    },
  ],
};

function workspace(root: string) {
  const read = (name: string) => fs.readFileSync(path.join(root, name), 'utf8');
  const save = (name: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  };
  const setSpec = (change: Partial<CanonicalSpec>) =>
    save('specs/local/books/TC-READ-001-save.md', renderSpec({ ...spec, ...change }));
  save(
    fixture,
    `interface FrameworkFixtures {
  existing: string;
}
export const test = base.extend<FrameworkFixtures>({
  existing: 'keep',
});
`,
  );
  fs.mkdirSync(path.dirname(path.join(root, page)), { recursive: true });
  setSpec({});
  const write = (input: unknown) =>
    spawnSync(
      process.execPath,
      ['--require', require.resolve('tsx/cjs'), path.resolve('tools/write-ui.ts'), spec.id],
      { cwd: root, input: JSON.stringify(input), encoding: 'utf8' },
    );
  return { read, save, setSpec, write };
}

test('writes a complete page, fixture and mirrored test once, preserving existing code', ({}, info) => {
  const { read, write } = workspace(info.outputPath('project'));
  const result = write(mapping);
  expect(result.status, result.stderr).toBe(0);
  expect(read(page)).toContain("getByRole('button', { name: 'Save book', exact: true })");
  expect(read(fixture)).toContain('new ReadingPage(page)');
  expect(read(fixture)).toContain("existing: 'keep'");
  const code = read(script);
  expect(code).toContain("from '../../../../src/fixtures'");
  expect(code).toContain("meta('TC-READ-001', 'smoke', 'ui')");
  expect(code).toContain("screenshotEvidence('Before')");
  expect(code).toContain("screenshotEvidence('After')");
  expect(code).toContain("expect(reading.status).toHaveText('1 saved book')");
  expect(code).toContain('expect(reading.saveButton).toBeDisabled()');
  expect(write(mapping).status).toBe(1);
  expect(read(script)).toBe(code);
});

test('refuses unreviewed cases, incomplete mappings and mismatched expectations before edits', ({}, info) => {
  const root = info.outputPath('negative');
  const { read, write, setSpec } = workspace(root);
  const original = read(fixture);
  setSpec({ status: 'draft' });
  expect(write(mapping).status).toBe(1);
  setSpec({});
  expect(write({ ...mapping, steps: mapping.steps.slice(0, 1) }).status).toBe(1);
  expect(
    write({
      ...mapping,
      steps: [mapping.steps[0], { click: 'saveButton', checks: [['saveButton', 'disabled']] }],
    }).status,
  ).toBe(1);
  expect(
    write({
      ...mapping,
      steps: [mapping.steps[0], { click: 'saveButton', checks: [['status', 'text', 'Wrong']] }],
    }).status,
  ).toBe(1);
  expect(read(fixture)).toBe(original);
  expect(fs.existsSync(path.join(root, page))).toBe(false);
  expect(fs.existsSync(path.join(root, script))).toBe(false);
});

import { expect, test } from '@playwright/test';
import { checkSource } from '../../tools/lib/conventions';

const rules = (file: string, code: string) => checkSource(file, code).map((v) => v.rule);

test.describe('convention checker', () => {
  test('flags a spec that breaks every rule', () => {
    const bad = [
      "import { test } from '@playwright/test';",
      "test('no id here', async ({ page }) => {",
      "  await page.locator('//div').click();",
      '  await page.waitForTimeout(500);',
      "  const password = 'hunter22';",
      '});',
      "test.only('[C1] x', async () => {});",
    ].join('\n');
    expect(rules('tests/ui/x.spec.ts', bad).sort()).toEqual(
      [
        'missing-case-id',
        'no-hardcoded-secret',
        'no-locators-in-tests',
        'no-only',
        'no-wait-for-timeout',
        'no-xpath',
        'use-project-fixtures',
      ].sort(),
    );
  });

  test('accepts a compliant spec', () => {
    const good = [
      "import { test, expect } from '../../src/fixtures';",
      "test('[C1234] works', async ({ loginPage }) => {",
      '  await loginPage.open();',
      '});',
      "test('[TC-LOGIN-001] local id works', async () => {});",
    ].join('\n');
    expect(checkSource('tests/ui/x.spec.ts', good)).toEqual([]);
  });

  test('page objects may use locators but not sleeps', () => {
    expect(rules('src/ui/pages/a.page.ts', "this.page.locator('.x');")).toEqual([]);
    expect(rules('src/ui/pages/a.page.ts', 'await this.page.waitForTimeout(1);')).toEqual([
      'no-wait-for-timeout',
    ]);
  });

  test('ignores comments and files outside src/tests', () => {
    expect(checkSource('src/a.ts', '// page.waitForTimeout(1)')).toEqual([]);
    expect(checkSource('tools/a.ts', 'page.waitForTimeout(1)')).toEqual([]);
  });
});

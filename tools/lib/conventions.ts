export interface Violation {
  file: string;
  line: number;
  rule: string;
  message: string;
}

const TEST_DIRS = /(^|\/)tests\/(api|ui|e2e)\//;
const SOURCE_DIRS = /(^|\/)(src|tests\/(api|ui|e2e|setup))\//;
const ALLOWLIST = [/src\/core\/env\.ts$/];
const TITLE_ID = /\[(?:C\d+|[A-Z][A-Z0-9]+(?:-[A-Z0-9]+)*-\d+)\]/;
const TEST_CALL = /\btest\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;

const lineOf = (text: string, index: number): number => text.slice(0, index).split('\n').length;

/** Mechanical rules from AGENTS.md. Pure function so it is unit-testable. `file` must use forward slashes. */
export function checkSource(file: string, text: string): Violation[] {
  const out: Violation[] = [];
  if (!SOURCE_DIRS.test(file) || ALLOWLIST.some((r) => r.test(file))) return out;
  const isSpec = TEST_DIRS.test(file) && file.endsWith('.spec.ts');
  const add = (line: number, rule: string, message: string) => out.push({ file, line, rule, message });

  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (line.startsWith('//') || line.startsWith('*') || line.startsWith('/*')) return;
    if (/waitForTimeout\s*\(/.test(line))
      add(i + 1, 'no-wait-for-timeout', 'Use web-first assertions/auto-waiting instead of fixed sleeps.');
    if (/xpath=|locator\(\s*['"`]\/\//.test(line))
      add(i + 1, 'no-xpath', 'XPath locators are forbidden; use getByRole/getByLabel/getByTestId.');
    if (/\b(test|describe)\.only\s*\(/.test(line)) add(i + 1, 'no-only', '.only must never be committed.');
    if (/\b(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*['"][^'"]{3,}['"]/i.test(line))
      add(i + 1, 'no-hardcoded-secret', 'Hardcoded credential/secret: read it from env (src/core/env.ts).');
    if (isSpec && /\bpage\.(locator|getBy\w+)\s*\(/.test(line))
      add(i + 1, 'no-locators-in-tests', 'Locators belong in page objects/components, not in spec files.');
  });

  if (isSpec) {
    if (/from\s+['"]@playwright\/test['"]/.test(text))
      add(
        1,
        'use-project-fixtures',
        "Import { test, expect } from the project fixtures ('src/fixtures'), not '@playwright/test'.",
      );
    for (const m of text.matchAll(TEST_CALL)) {
      if (!TITLE_ID.test(m[2])) {
        add(
          lineOf(text, m.index ?? 0),
          'missing-case-id',
          `Test title must start with the case ID, e.g. [C1234] or [TC-LOGIN-001]: "${m[2]}"`,
        );
      }
    }
  }
  return out;
}

import { expect, test } from '@playwright/test';
import { parseTxtCases, rawToSpec } from '../../tools/lib/txt-parser';

const SAMPLE = `
ignored preamble
# TC-LOGIN-001: Login works
Priority: High
Tags: smoke, @auth
Type: ui
Preconditions:
- User exists
- Account active
Steps:
1. Open login page => Form is visible
2. Submit valid credentials
   Expected: Dashboard is shown
3. Log out

# Case without id
Steps:
1. Do something => Something happens
`;

test.describe('txt-parser', () => {
  test('parses ids, metadata, preconditions and steps', () => {
    const [a, b] = parseTxtCases(SAMPLE);
    expect(a.id).toBe('TC-LOGIN-001');
    expect(a.title).toBe('Login works');
    expect(a.tags).toEqual(['smoke', 'auth']);
    expect(a.preconditions).toEqual(['User exists', 'Account active']);
    expect(a.steps).toEqual([
      { action: 'Open login page', expected: 'Form is visible' },
      { action: 'Submit valid credentials', expected: 'Dashboard is shown' },
      { action: 'Log out', expected: '' },
    ]);
    expect(b.id).toBeUndefined();
  });

  test('rawToSpec generates ids, normalises priority and flags missing expectations', () => {
    const cases = parseTxtCases(SAMPLE);
    const spec = rawToSpec(cases[0], 'manual-cases/login.txt', 0);
    expect(spec.priority).toBe('high');
    expect(spec.type).toBe('ui');
    expect(spec.open_questions).toEqual(['Step 3 has no expected result: what must be verified?']);

    const generated = rawToSpec(cases[1], 'manual-cases/my file.txt', 1);
    expect(generated.id).toMatch(/^TC-MY-FILE-[A-F0-9]{12}-2$/);
  });
});

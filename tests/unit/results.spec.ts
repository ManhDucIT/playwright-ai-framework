import { expect, test } from '@playwright/test';
import { collectResults } from '../../tools/lib/results';

const report = {
  suites: [
    {
      specs: [],
      suites: [
        {
          specs: [
            {
              title: '[C100] passes',
              tests: [{ status: 'expected', results: [{ status: 'passed', duration: 1500 }] }],
            },
            {
              title: '[C200] fails',
              tests: [
                {
                  status: 'unexpected',
                  results: [
                    { status: 'failed', duration: 400, error: { message: '\u001b[31mboom\u001b[0m' } },
                  ],
                },
              ],
            },
            {
              title: '[C300] flaky',
              tests: [
                {
                  status: 'flaky',
                  results: [
                    { status: 'failed', duration: 10 },
                    { status: 'passed', duration: 10 },
                  ],
                },
              ],
            },
            { title: '[C400] skipped', tests: [{ status: 'skipped', results: [] }] },
            {
              title: '[TC-DEMO-001] local id',
              tests: [{ status: 'expected', results: [{ status: 'passed', duration: 1 }] }],
            },
            // same id in two projects: failure must win
            {
              title: '[C500] multi',
              tests: [{ status: 'unexpected', results: [{ status: 'failed', duration: 1 }] }],
            },
            {
              title: '[C500] multi',
              tests: [{ status: 'expected', results: [{ status: 'passed', duration: 1 }] }],
            },
          ],
        },
      ],
    },
  ],
};

test.describe('collectResults', () => {
  test('maps playwright statuses to TestRail statuses', () => {
    const { results, ignored } = collectResults(report);
    const byId = Object.fromEntries(results.map((r) => [r.case_id, r]));

    expect(byId[100]).toMatchObject({ status_id: 1, elapsed: '2s' });
    expect(byId[200].status_id).toBe(5);
    expect(byId[200].comment).toContain('boom');
    expect(byId[200].comment).not.toContain('\u001b');
    expect(byId[300]).toMatchObject({ status_id: 1 });
    expect(byId[300].comment).toContain('flaky');
    expect(byId[400]).toBeUndefined();
    expect(byId[500].status_id).toBe(5);
    expect(ignored).toEqual(['TC-DEMO-001']);
  });
});

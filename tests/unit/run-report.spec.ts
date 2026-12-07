import path from 'node:path';
import { expect, test } from '@playwright/test';
import { renderRunReport, type TestRun } from '../../tools/lib/run-report';

test('report keeps failed attempts and checkpoint evidence in one HTML file', () => {
  const clean: TestRun = {
    caseId: 'TC-ORDER-001',
    title: 'Đơn hàng <nháp>',
    file: 'api/local/orders/payment/refunds/TC-ORDER-001.spec.ts',
    project: 'api',
    testId: 'run-clean',
    repeat: 0,
    retry: 0,
    resultIndex: 0,
    status: 'passed',
    start: '2026-12-06T09:00:00.000Z',
    duration: 8,
    tags: ['@ui', '@smoke'],
  };
  const mixed = {
    ...clean,
    caseId: 'C1234',
    title: 'Sign in',
    file: 'ui/testrail/auth/login/C1234.spec.ts',
    testId: 'run-mixed',
    project: 'ui-chromium',
    tags: ['@auth', '@ui'],
    steps: [{ title: 'Open sign-in form', duration: 8, steps: [] }],
    attachments: [
      {
        name: 'screenshot',
        contentType: 'image/png',
        file: path.resolve('reports', 'verification', 'C1234', 'test-results', 'login.png'),
      },
      {
        name: 'Login checkpoint',
        contentType: 'image/png',
        file: path.resolve('reports', 'verification', 'C1234', 'run-attachments', 'checkpoint.png'),
      },
    ],
  };
  const root = path.resolve('reports');
  const report = renderRunReport(
    [
      {
        runs: [
          clean,
          { ...clean, repeat: 1, start: '2026-12-06T09:00:01.000Z' },
          { ...clean, repeat: 2, start: '2026-12-06T09:00:02.000Z' },
        ],
      },
      {
        runs: [
          { ...mixed, status: 'failed', start: '2026-12-06T09:00:03.000Z' },
          { ...mixed, retry: 1, resultIndex: 1, start: '2026-12-06T09:00:04.000Z' },
        ],
      },
    ],
    path.join(root, 'index.html'),
  );

  expect(report).toContain('3/3 passed');
  expect(report).toContain('2 attempts');
  expect(report).toContain('data-outcome-filter="all" aria-pressed="true">All <span>2</span>');
  expect(report).toContain('data-outcome-filter="passed" aria-pressed="false">Passed <span>1</span>');
  expect(report).toContain('data-outcome-filter="flaky" aria-pressed="false">Flaky <span>1</span>');
  expect(report).toContain('data-outcome-filter="failed" aria-pressed="false">Failed <span>0</span>');
  expect(report).toContain('data-outcome-filter="skipped" aria-pressed="false">Skipped <span>0</span>');
  expect(report).toContain('<time datetime="2026-12-06T09:00:04.000Z">2026-12-06 09:00:04</time>');
  expect(report).toContain('<small>&lt;1 s</small>');
  expect(report).toContain('<html lang="en">');
  expect(report).toContain("Intl.DateTimeFormat('en-GB'");
  expect(report).toContain('Đơn hàng &lt;nháp&gt;');
  expect(report).toContain('ui/testrail/auth/login');
  expect(report).toContain('data-feature-choice="auth" aria-pressed="false">auth</button>');
  expect(report).toMatch(
    /data-feature-choice="orders\/payment"[^<]+<\/button><button[^>]+aria-label="Subfolders of orders\/payment">›<\/button><\/div>\s*<ul[^>]+hidden><li><div[^>]+><button[^>]+data-feature-choice="orders\/payment\/refunds"[^>]*>refunds<\/button>/,
  );
  expect(report).not.toContain('Open Playwright report');
  expect(report).toMatch(/href="#run-\d+">Run 1 · Retry 1<\/a>/);
  expect(report).toContain(
    '<div class="case-heading"><strong class="case-id">C1234</strong><span class="case-title">Sign in</span>',
  );
  expect(report).toMatch(/href="#run-\d+"><strong class="case-id">TC-ORDER-001<\/strong>/);
  const summary = report.match(/<tr data-case="case-0".*?<\/tr>/s)?.[0];
  const attempts = report.match(/<tbody id="case-0" class="attempts" hidden>.*?<\/tbody>/s)?.[0];
  expect(summary).toContain('class="tag tag-project">ui-chromium</span>');
  expect(summary).toContain('class="tag tag-test">auth</span>');
  expect(attempts).toContain('Run 1 · Retry 1');
  expect(attempts).not.toContain('class="tags"');
  expect(report).toContain('"title":"Open sign-in form"');
  expect(report.match(/"file":"verification\/C1234\/test-results\/login.png"/g)).toHaveLength(1);
  expect(report).not.toContain('<th scope="col">Details</th>');
  expect(report).not.toContain('id="detail-attachments-title"');
  expect(report).not.toContain('>Evidence</a>');
  expect(report.indexOf('Retry 1')).toBeLessThan(report.indexOf('09:00:03.000Z'));
  expect(report.indexOf('data-search="C1234')).toBeLessThan(report.indexOf('data-search="TC-ORDER-001'));
  expect(report).not.toContain('09:00:01.000Z');
});

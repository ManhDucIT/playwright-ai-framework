import { expect, test } from '@playwright/test';
import { TestRailClient, type FetchLike } from '../../tools/lib/testrail-client';
import { caseToSpec } from '../../tools/lib/testrail-mapper';

function fakeFetch(pages: unknown[]): {
  fetchImpl: FetchLike;
  calls: { url: string; auth: string; body?: string }[];
} {
  const calls: { url: string; auth: string; body?: string }[] = [];
  let i = 0;
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push({ url, auth: init.headers.Authorization, body: init.body });
    const payload = pages[Math.min(i++, pages.length - 1)];
    return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
  };
  return { fetchImpl, calls };
}

const cfg = { url: 'https://example.testrail.io/', email: 'qa@example.com', apiKey: 'key' };

test.describe('TestRail client & mapper', () => {
  test('getCases follows pagination and sends basic auth', async () => {
    const { fetchImpl, calls } = fakeFetch([
      { cases: [{ id: 1 }], _links: { next: '/api/v2/get_cases/5&offset=250' } },
      { cases: [{ id: 2 }], _links: { next: null } },
    ]);
    const cases = await new TestRailClient(cfg, fetchImpl).getCases(5, { suiteId: 9 });

    expect(cases.map((c) => c.id)).toEqual([1, 2]);
    expect(calls[0].url).toBe(
      'https://example.testrail.io/index.php?/api/v2/get_cases/5&suite_id=9&limit=250&offset=0',
    );
    expect(calls[0].auth).toBe('Basic ' + Buffer.from('qa@example.com:key').toString('base64'));
  });

  test('getCases supports the legacy array response', async () => {
    const { fetchImpl } = fakeFetch([[{ id: 7 }]]);
    expect((await new TestRailClient(cfg, fetchImpl).getCases(1)).map((c) => c.id)).toEqual([7]);
  });

  test('retries on HTTP 429', async () => {
    const responses = [
      { ok: false, status: 429, headers: { get: () => '0' }, text: async () => '' },
      { ok: true, status: 200, text: async () => '{"id":3}' },
    ];
    let n = 0;
    const fetchImpl: FetchLike = async () => responses[n++];
    const res = await new TestRailClient(cfg, fetchImpl, async () => undefined).getCase(3);
    expect(res).toEqual({ id: 3 });
  });

  test('caseToSpec maps separated steps and flags gaps as open questions', () => {
    const spec = caseToSpec(
      {
        id: 42,
        title: ' Pay with card ',
        section_id: 1,
        priority_id: 4,
        refs: 'JIRA-1, JIRA-2',
        custom_preconds: '- cart has items\n- user logged in',
        custom_steps_separated: [
          { content: 'Open checkout', expected: 'Form visible' },
          { content: 'Pay', expected: '' },
        ],
      },
      'https://example.testrail.io',
      { id: 1, name: 'Checkout Flow', parent_id: null },
    );
    expect(spec).toMatchObject({
      id: 'C42',
      title: 'Pay with card',
      priority: 'critical',
      tags: ['checkout-flow', 'JIRA-1', 'JIRA-2'],
      preconditions: ['cart has items', 'user logged in'],
      status: 'draft',
    });
    expect(spec.open_questions).toEqual(['Step 2 has no expected result: what must be verified?']);
    expect(spec.source_ref).toBe('https://example.testrail.io/index.php?/cases/view/42');
  });

  test('caseToSpec falls back to the text steps field', () => {
    const spec = caseToSpec(
      {
        id: 1,
        title: 'Old style',
        section_id: 1,
        custom_steps: '1. Do A\n2. Do B',
        custom_expected: 'B done',
      },
      'https://x',
    );
    expect(spec.steps).toEqual([
      { action: 'Do A', expected: '' },
      { action: 'Do B', expected: 'B done' },
    ]);
  });
});

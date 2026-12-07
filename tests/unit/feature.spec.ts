import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import config from '../../feature-sources.example.json';
import { featureDraft, validateDraft } from '../../tools/lib/feature-draft';
import { featureSources, resolveFeature } from '../../tools/lib/feature-sources';

const urls = {
  jira: 'https://example.atlassian.net/browse/APP-42',
  confluence: 'https://example.atlassian.net/wiki/spaces/APP/pages/42/Feature',
  github: 'https://github.com/example-org/web/issues/42',
  gitlab: 'https://gitlab.com/example-org/group/worker/-/issues/42',
} as const;
const providers = Object.keys(urls) as (keyof typeof urls)[];

for (let mask = 1; mask < 2 ** providers.length; mask++) {
  const active = providers.filter((_, index) => mask & (1 << index));
  const inactive = providers.filter((provider) => !active.includes(provider));

  test(`feature routing with ${active.join(', ')}`, () => {
    const sources = featureSources.parse(
      Object.fromEntries(active.map((provider) => [provider, config[provider]])),
    );
    expect(active.map((provider) => resolveFeature(sources, urls[provider]).provider)).toEqual(active);
    for (const provider of inactive) {
      expect(() => resolveFeature(sources, urls[provider])).toThrow('in-scope');
    }
  });
}

test('resolves stable scoped identities and rejects unsupported entry URLs', () => {
  const sources = featureSources.parse(config);
  const jira = resolveFeature(sources, urls.jira);
  expect(resolveFeature(sources, urls.jira + '?tracking=test#comment').id).toBe(jira.id);
  expect(resolveFeature(sources, 'https://github.com/example-org/api/issues/42').id).not.toBe(
    resolveFeature(sources, urls.github).id,
  );
  expect(
    resolveFeature(sources, 'https://example.atlassian.net/wiki/pages/viewpage.action?pageId=42').id,
  ).toBe(resolveFeature(sources, urls.confluence).id);
  for (const url of [
    'https://github.com/example-org/web/blob/main/R',
    'https://gitlab.com/example-org/group/worker/-/blob/feature/docs/spec.md',
  ]) {
    expect(resolveFeature(sources, url).kind).toBe('file');
  }
  for (const url of [
    'https://github.com/example-org/web/pull/42',
    'https://gitlab.com/example-org/group/worker/-/merge_requests/42',
    'https://github.com/unconfigured/web/issues/42',
    'https://example.atlassian.net/wiki/spaces/OTHER/pages/42/Feature',
    'https://example.atlassian.net/browse/OTHER-42',
  ]) {
    expect(() => resolveFeature(sources, url)).toThrow('in-scope');
  }
  expect(featureSources.safeParse({}).success).toBe(false);
  expect(featureSources.safeParse({ ...config, other: config.github }).success).toBe(false);
});

const txt =
  '# Review application\nType: ui\nPriority:\nTags:\nUI Sites:\nPreconditions:\nSteps:\n1. Open an application => Status is visible';
const exampleDraft = {
  feature: urls.jira,
  retrievals: [
    { provider: 'jira', target: urls.jira, outcome: 'read', detail: 'Acceptance criteria read' },
    { provider: 'confluence', target: urls.confluence, outcome: 'denied', detail: 'Access denied' },
  ],
  evidence: [
    {
      id: 'ac-1',
      kind: 'requirement',
      url: urls.jira,
      location: 'AC1',
      finding: 'Application displays its status',
    },
    {
      id: 'code-1',
      kind: 'code',
      url: 'https://github.com/example-org/web',
      location: 'src/status.ts:3',
      revision: 'a'.repeat(40),
      finding: 'Status is omitted',
    },
  ],
  requirements: [{ id: 'status', rule: 'Display status', evidence: ['ac-1'] }],
  questions: [],
  cases: [
    {
      id: 'show-status',
      condition: 'Open existing application',
      requirements: ['status'],
      steps: [['ac-1']],
      txt,
    },
  ],
};

test('research can be saved with open questions, but publication requires a confirmed answer', () => {
  const draft = featureDraft.parse({
    ...exampleDraft,
    questions: [
      {
        id: 'status-format',
        question: 'Which format applies?',
        context: 'Confluence denied access.',
        affects: ['status'],
      },
    ],
  });
  const output = 'manual-cases/test-feature';
  expect(() => validateDraft(draft, output)).not.toThrow();
  expect(() => validateDraft(draft, output, true)).toThrow('Unanswered question');
  draft.questions[0].answerEvidence = 'answer-1';
  draft.evidence.push({ id: 'answer-1', kind: 'confirmation', finding: 'Display the human-readable status' });
  expect(() => validateDraft(draft, output, true)).not.toThrow();
  draft.cases[0].steps = [['code-1']];
  expect(() => validateDraft(draft, output, true)).toThrow('requirement or confirmation evidence');
});

test('publishes valid TXT for ingestion and preserves QA edits on rerun', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'feature-workflow-'));
  const workspace = process.cwd();
  const run = (tool: string, ...args: string[]) =>
    execFileSync(
      process.execPath,
      [
        '--import',
        path.join(workspace, 'node_modules/tsx/dist/loader.mjs'),
        path.join(workspace, 'tools', tool + '.ts'),
        ...args,
      ],
      { cwd: tmp, encoding: 'utf8', stdio: 'pipe' },
    );

  try {
    fs.mkdirSync(path.join(tmp, 'manual-cases'));
    fs.mkdirSync(path.join(tmp, '.feature-drafts'));
    fs.writeFileSync(path.join(tmp, 'feature-sources.json'), JSON.stringify(config));
    const result = resolveFeature(featureSources.parse(config), urls.jira);
    fs.writeFileSync(path.join(tmp, result.dossier), JSON.stringify(exampleDraft));
    expect(run('feature', 'publish', urls.jira)).toContain('Created');
    expect(run('feature', 'publish', urls.jira)).toContain('Retained');
    expect(run('ingest-txt', '--check', result.output)).toContain('0 open question(s)');
    const file = path.join(tmp, result.output, 'show-status.txt');
    const edited = txt.replace('Status is visible', 'Application status is visible');
    fs.writeFileSync(file, edited);
    expect(() => run('feature', 'publish', urls.jira)).toThrow('Review and reconcile');
    expect(fs.readFileSync(file, 'utf8')).toBe(edited);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

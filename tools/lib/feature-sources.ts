import { createHash } from 'node:crypto';
import { z } from 'zod';

const text = z.string().trim().min(1);
const projectKey = /^[A-Z][A-Z0-9_]*$/;
const repoPath = /^[\w.-]+(?:\/[\w.-]+)+$/;

function parseUrl(value: string): URL {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Use an HTTP(S) URL without embedded credentials.');
  }
  return url;
}

const base = z
  .object({
    baseUrl: z
      .string()
      .url()
      .refine((value) => {
        if (!URL.canParse(value)) return false;
        const url = new URL(value);
        return (
          ['https:', 'http:'].includes(url.protocol) &&
          !url.username &&
          !url.password &&
          !url.search &&
          !url.hash &&
          !url.pathname.includes('%')
        );
      }, 'Use an HTTP(S) base URL without credentials, query, fragment or encoded path.'),
    mcp: text,
  })
  .strict();

const git = base.extend({
  repos: z
    .array(
      text.regex(repoPath).refine((value) => value.split('/').every((part) => part !== '.' && part !== '..')),
    )
    .nonempty(),
  defaultRef: text.optional(),
});

export const featureSources = z
  .object({
    jira: base
      .extend({
        projects: z.array(text.regex(projectKey)).nonempty(),
        acceptanceCriteriaField: text.optional(),
      })
      .optional(),
    confluence: base.extend({ spaces: z.array(text).nonempty() }).optional(),
    github: git.optional(),
    gitlab: git.optional(),
  })
  .strict()
  .refine((config) => Object.values(config).some(Boolean), 'Enable at least one feature source.');

export type FeatureSources = z.infer<typeof featureSources>;
export type Provider = keyof FeatureSources;

function sourcePath(url: URL, baseUrl: string): string | undefined {
  const site = parseUrl(baseUrl);
  const prefix = site.pathname.replace(/\/$/, '');
  if (url.origin === site.origin && url.pathname.startsWith(prefix + '/')) {
    return url.pathname.slice(prefix.length + 1);
  }
}

export function resolveFeature(config: FeatureSources, input: string) {
  const url = parseUrl(input);
  const candidates: { provider: Provider; kind: 'issue' | 'page' | 'file'; key: string; scope?: string }[] =
    [];
  if (config.jira) {
    const match = sourcePath(url, config.jira.baseUrl)?.match(/^browse\/([A-Z][A-Z0-9_]*)-(\d+)\/?$/);
    if (match && config.jira.projects.includes(match[1])) {
      candidates.push({ provider: 'jira', kind: 'issue', key: match[1] + '-' + match[2], scope: match[1] });
    }
  }

  if (config.confluence) {
    const relative = sourcePath(url, config.confluence.baseUrl);
    const modern = relative?.match(/^spaces\/([^/]+)\/pages\/(\d+)(?:\/[^/]*)?\/?$/);
    const legacy = relative === 'pages/viewpage.action' ? url.searchParams.get('pageId') : null;
    const id = modern?.[2] ?? legacy;
    const scope = modern ? decodeURIComponent(modern[1]) : undefined;
    if (id && /^\d+$/.test(id) && (!scope || config.confluence.spaces.includes(scope))) {
      candidates.push({ provider: 'confluence', kind: 'page', key: id, scope });
    }
  }

  for (const provider of ['github', 'gitlab'] as const) {
    const source = config[provider];
    const relative = source && sourcePath(url, source.baseUrl);
    if (!relative) continue;
    const pattern =
      provider === 'github' ? /^([^/]+\/[^/]+)\/(issues|blob)\/(.+)$/ : /^(.+)\/-\/(issues|blob)\/(.+)$/;
    const match = relative.match(pattern);
    if (!match) continue;
    const [, repo, route, locator] = match;
    const scope = source.repos.find((allowed) =>
      provider === 'github' ? allowed.toLowerCase() === repo.toLowerCase() : allowed === repo,
    );
    const validLocator =
      route === 'issues' ? /^\d+\/?$/.test(locator) : /^[^/]+\/.+$/u.test(locator) && !locator.endsWith('/');
    if (!scope || !validLocator) continue;
    const key = route === 'issues' ? locator.replace(/\/$/, '') : locator;
    candidates.push({ provider, kind: route === 'issues' ? 'issue' : 'file', key, scope });
  }

  if (candidates.length !== 1) {
    throw new Error(
      'Use an in-scope Jira issue, Confluence page, or GitHub/GitLab issue or specification file URL. PR/MR URLs are for research context.',
    );
  }
  const [feature] = candidates;
  const connection = config[feature.provider]!;
  const scopeKey = feature.provider === 'github' ? feature.scope?.toLowerCase() : feature.scope;
  const namespace = parseUrl(connection.baseUrl).href.replace(/\/$/, '');
  const id = createHash('sha256')
    .update(
      JSON.stringify([
        feature.provider,
        namespace,
        feature.kind,
        feature.kind === 'page' ? null : scopeKey,
        feature.key,
      ]),
    )
    .digest('hex')
    .slice(0, 20);
  const folder = feature.provider + '-' + id;

  // Keep the legacy Confluence lookup parameter. Leave tracking queries and anchors out of the feature record.
  if (!(feature.provider === 'confluence' && url.pathname.endsWith('/pages/viewpage.action')))
    url.search = '';
  else url.search = new URLSearchParams({ pageId: feature.key }).toString();
  url.hash = '';
  return {
    ...feature,
    id: folder,
    url: url.href,
    sources: config,
    dossier: `.feature-drafts/${folder}.json`,
    output: `manual-cases/${folder}`,
  };
}

import path from 'node:path';
import { renderDetails } from './run-report-detail';
import { reportStyles } from './run-report-styles';

export interface ReportStep {
  title: string;
  category?: string;
  duration: number;
  error?: string;
  steps: ReportStep[];
}

export interface ReportAttachment {
  name: string;
  contentType: string;
  file: string;
  preview?: string;
}

export interface TraceSample {
  time: string;
  action: string;
  detail: string;
}

export interface TestRun {
  caseId: string;
  title: string;
  file: string;
  project: string;
  testId: string;
  repeat: number;
  retry: number;
  resultIndex: number;
  status: string;
  start: string;
  duration: number;
  tags?: string[];
  steps?: ReportStep[];
  errors?: string[];
  attachments?: ReportAttachment[];
  sampleTrace?: TraceSample[];
}

export interface RunReport {
  runs: TestRun[];
}

const statusNames: Record<string, string> = {
  passed: 'Passed',
  failed: 'Failed',
  timedOut: 'Timed out',
  interrupted: 'Interrupted',
  skipped: 'Skipped',
};

const outcomeFilters = {
  all: 'All',
  passed: 'Passed',
  failed: 'Failed',
  flaky: 'Flaky',
  skipped: 'Skipped',
} as const;

function caseOutcome(runs: TestRun[]): Exclude<keyof typeof outcomeFilters, 'all'> {
  const passed = runs.some((run) => run.status === 'passed');
  const failed = runs.some((run) => run.status !== 'passed' && run.status !== 'skipped');
  if (failed) return passed ? 'flaky' : 'failed';
  return passed ? 'passed' : 'skipped';
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

function formatDuration(milliseconds: number): string {
  if (milliseconds < 0) return '—';
  if (milliseconds < 1000) return '<1 s';
  return `${Math.round(milliseconds / 1000)} s`;
}

function renderFeatureTree(paths: Set<string>): string {
  const children = new Map<string, Set<string>>();
  for (const feature of paths) {
    let parent = '';
    for (const name of feature.split('/').filter(Boolean)) {
      const siblings = children.get(parent) ?? new Set<string>();
      siblings.add(name);
      children.set(parent, siblings);
      parent = parent ? `${parent}/${name}` : name;
    }
  }

  let branchIndex = 0;
  function renderChildren(parent: string): string {
    return [...(children.get(parent) ?? [])]
      .sort()
      .map((name) => {
        const feature = parent ? `${parent}/${name}` : name;
        const label = escapeHtml(feature);
        const selection = `<button type="button" data-feature-choice="${label}" aria-pressed="false">${escapeHtml(name)}</button>`;
        if (!children.has(feature)) return `<li><div class="feature-row">${selection}</div></li>`;
        const id = `feature-branch-${branchIndex++}`;
        return `<li><div class="feature-row">${selection}<button class="feature-toggle" type="button" aria-expanded="false" aria-controls="${id}" aria-label="Subfolders of ${label}">›</button></div>
          <ul id="${id}" hidden>${renderChildren(feature)}</ul></li>`;
      })
      .join('');
  }

  return renderChildren('');
}

export function renderRunReport(reports: RunReport[], outputFile: string): string {
  const byCase = new Map<string, TestRun[]>();
  const details: Record<string, TestRun> = {};
  let detailIndex = 0;
  const relativeUrl = (file: string) =>
    path
      .relative(path.dirname(outputFile), path.resolve(file))
      .split(path.sep)
      .map(encodeURIComponent)
      .join('/');
  for (const { runs } of reports) {
    for (const run of runs) {
      const key = JSON.stringify([run.caseId, run.file, run.caseId ? '' : run.title]);
      const group = byCase.get(key) ?? [];
      group.push(run);
      byCase.set(key, group);
    }
  }

  const latestFirst = (left: TestRun, right: TestRun) => right.start.localeCompare(left.start);
  const cases = [...byCase.values()]
    .map((runs) => runs.sort(latestFirst))
    .sort(([left], [right]) => latestFirst(left, right));
  const types = new Set<string>();
  const sources = new Set<string>();
  const features = new Set<string>();
  const outcomes = { all: cases.length, passed: 0, failed: 0, flaky: 0, skipped: 0 };
  const tags = (runs: TestRun[]) => {
    const projects = new Set(runs.map((run) => run.project).filter(Boolean));
    const testTags = new Set(runs.flatMap((run) => (run.tags ?? []).map((tag) => tag.replace(/^@/, ''))));
    return `<div class="tags">${[...new Set([...projects, ...testTags])]
      .map(
        (tag) =>
          `<span class="tag ${projects.has(tag) || /^(ui|api|e2e)$/.test(tag) ? 'tag-project' : 'tag-test'}">${escapeHtml(tag)}</span>`,
      )
      .join('')}</div>`;
  };
  const rows = cases.map((runs, index) => {
    const latest = runs[0];
    const parts = latest.file.split('/');
    const type = parts[0];
    const hasSource = parts[1] === 'local' || parts[1] === 'testrail';
    const source = hasSource ? parts[1] : /^C\d+$/.test(latest.caseId) ? 'testrail' : 'local';
    const feature = parts.slice(hasSource ? 2 : 1, -1).join('/');
    const folder = parts.slice(0, -1).join('/');
    types.add(type);
    sources.add(source);
    if (feature) features.add(feature);
    const allPassed = runs.every((run) => run.status === 'passed');
    const expandable = runs.length > 1 && !allPassed;
    const outcome = caseOutcome(runs);
    outcomes[outcome]++;
    const id = `case-${index}`;
    const timestamp = (start: string) =>
      `<time datetime="${escapeHtml(start)}">${escapeHtml(start.slice(0, 19).replace('T', ' '))}</time>`;
    const link = (run: TestRun, caption: string) => {
      const id = `run-${detailIndex++}`;
      // Older passing runs may include a redundant automatic end-of-test screenshot.
      const hasCheckpoint =
        run.status === 'passed' &&
        run.attachments?.some(
          (attachment) => attachment.name !== 'screenshot' && attachment.contentType.startsWith('image/'),
        );
      details[id] = {
        ...run,
        attachments: run.attachments
          ?.filter(
            (attachment) =>
              !hasCheckpoint ||
              attachment.name !== 'screenshot' ||
              !attachment.contentType.startsWith('image/'),
          )
          .map((attachment) => ({
            ...attachment,
            file: attachment.file.startsWith('data:') ? attachment.file : relativeUrl(attachment.file),
          })),
      };
      return `<a class="run-link" href="#${id}">${caption}</a>`;
    };
    const title = `${latest.caseId ? `<strong class="case-id">${escapeHtml(latest.caseId)}</strong>` : ''}<span class="case-title">${escapeHtml(latest.title)}</span>`;
    const summary = `<tr data-case="${id}" data-search="${escapeHtml(`${latest.caseId} ${latest.title}`)}"
      data-source="${escapeHtml(source)}" data-type="${escapeHtml(type)}" data-feature="${escapeHtml(feature)}" data-outcome="${outcome}">
      <td>${expandable ? `<button type="button" aria-expanded="false" aria-controls="${id}" aria-label="Expand runs for ${escapeHtml(latest.caseId || latest.title)}">+</button>` : ''}</td>
      <td><div class="case-heading">${expandable ? title : link(latest, title)}</div>${tags(runs)}</td>
      <td><code>${escapeHtml(folder)}</code></td>
      <td><span class="status ${outcome === 'passed' ? 'pass' : outcome === 'failed' ? 'fail' : outcome === 'skipped' ? 'skip' : 'review'}">${outcomeFilters[outcome]}</span>${runs.length > 1 ? `<small>${allPassed ? `${runs.length}/${runs.length} passed` : `${runs.length} attempts`}</small>` : ''}</td>
      <td>${timestamp(latest.start)}</td>
    </tr>`;
    if (!expandable) return `<tbody>${summary}</tbody>`;
    const attempts = runs
      .map(
        (run) => `<tr><td></td><td>
      <div class="attempt-heading">${link(run, `Run ${run.repeat + 1}${run.retry ? ` · Retry ${run.retry}` : ''}`)}
      <small>${escapeHtml(formatDuration(run.duration))}</small></div></td>
      <td></td><td><span class="status ${run.status === 'passed' ? 'pass' : run.status === 'failed' ? 'fail' : 'review'}">${escapeHtml(statusNames[run.status] ?? run.status)}</span></td>
      <td>${timestamp(run.start)}</td></tr>`,
      )
      .join('');
    return `<tbody>${summary}</tbody><tbody id="${id}" class="attempts" hidden>${attempts}</tbody>`;
  });
  const options = (values: Set<string>, label = (value: string) => value) =>
    [...values]
      .sort()
      .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(label(value))}</option>`)
      .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Playwright test runs</title>
<style>${reportStyles}</style>
</head>
<body><main id="report-list">
<header class="report-header"><h1>Playwright test runs</h1></header>
<section class="workspace" aria-label="Test results">
<div class="outcome-toolbar">
<div class="outcome-filters" role="group" aria-label="Filter test cases by result">
${Object.entries(outcomeFilters)
  .map(
    ([key, label]) =>
      `<button type="button" data-outcome-filter="${key}" aria-pressed="${key === 'all'}">${label} <span>${outcomes[key as keyof typeof outcomeFilters]}</span></button>`,
  )
  .join('')}
</div>
</div>
<div class="filters">
<div class="filter"><label for="search">Search by case name or ID</label><input id="search" type="search"></div>
<div class="filter"><label for="source">Source</label><select id="source"><option value="">All sources</option>${options(sources, (source) => (source === 'testrail' ? 'TestRail' : 'Local'))}</select></div>
<div class="filter"><label for="type">Test type</label><select id="type"><option value="">All types</option>${options(types, (type) => type.toUpperCase())}</select></div>
<div class="filter feature-filter"><span id="feature-label">Feature</span>
<details id="feature" class="feature-picker">
<summary aria-labelledby="feature-label feature-selection"><span id="feature-selection">All features</span></summary>
<ul class="feature-menu" aria-labelledby="feature-label">
<li><div class="feature-row"><button type="button" data-feature-choice="" aria-pressed="true">All features</button></div></li>
${renderFeatureTree(features)}
</ul>
</details></div>
</div>
<p id="count" aria-live="polite"></p>
<div class="table-wrap" role="region" aria-label="Test case table" tabindex="0"><table class="report-table">
<thead><tr><th scope="col">Runs</th><th scope="col">Test case</th><th scope="col">Folder under tests/</th><th scope="col">Result</th><th scope="col" aria-sort="descending">Start time</th></tr></thead>
${rows.join('')}
</table></div>
</section>
</main>
<script>
const search = document.querySelector('#search');
const source = document.querySelector('#source');
const type = document.querySelector('#type');
const feature = document.querySelector('#feature');
const featureSummary = feature.querySelector('summary');
const featureSelection = document.querySelector('#feature-selection');
const featureChoices = feature.querySelectorAll('[data-feature-choice]');
const outcomeButtons = document.querySelectorAll('[data-outcome-filter]');
let selectedFeature = '';
let selectedOutcome = 'all';
const cases = [...document.querySelectorAll('[data-case]')];
const count = document.querySelector('#count');
const dateTime = new Intl.DateTimeFormat('en-GB', {
  year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit',
  minute: '2-digit', second: '2-digit',
});
document.querySelectorAll('time').forEach(time => {
  time.textContent = dateTime.format(new Date(time.dateTime));
});
function filter() {
  const query = search.value.trim().toLocaleLowerCase();
  const outcomes = {all:0,passed:0,failed:0,flaky:0,skipped:0};
  let visible = 0;
  for (const row of cases) {
    const data = row.dataset;
    const matchesFilters = data.search.toLocaleLowerCase().includes(query) &&
      (!source.value || data.source === source.value) &&
      (!type.value || data.type === type.value) &&
      (!selectedFeature || data.feature === selectedFeature || data.feature.startsWith(selectedFeature + '/'));
    if (matchesFilters) {
      outcomes.all++;
      outcomes[data.outcome]++;
    }
    const matches = matchesFilters && (selectedOutcome === 'all' || data.outcome === selectedOutcome);
    row.parentElement.hidden = !matches;
    const group = document.getElementById(data.case);
    if (group) group.hidden = !matches || row.querySelector('button').getAttribute('aria-expanded') !== 'true';
    if (matches) visible++;
  }
  for (const button of outcomeButtons) button.querySelector('span').textContent = outcomes[button.dataset.outcomeFilter];
  count.textContent = visible === 0 ? 'No matching test cases' : visible + ' / ' + cases.length + ' test cases';
}
for (const row of cases) {
  const button = row.querySelector('button');
  if (!button) continue;
  const label = button.getAttribute('aria-label').slice('Expand'.length);
  button.addEventListener('click', () => {
    const expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    button.setAttribute('aria-label', (expanded ? 'Expand' : 'Collapse') + label);
    button.textContent = expanded ? '+' : '−';
    filter();
  });
}
document.querySelector('.report-table').addEventListener('click', event => {
  if (event.target.closest('a, button') || window.getSelection()?.toString()) return;
  event.target.closest('tr')?.querySelector('.run-link')?.click();
});
search.addEventListener('input', filter);
for (const select of [source, type]) select.addEventListener('change', filter);
for (const button of outcomeButtons) {
  button.addEventListener('click', () => {
    selectedOutcome = button.dataset.outcomeFilter;
    for (const option of outcomeButtons) option.setAttribute('aria-pressed', String(option === button));
    filter();
  });
}
for (const choice of featureChoices) {
  choice.addEventListener('click', () => {
    selectedFeature = choice.dataset.featureChoice;
    featureSelection.textContent = selectedFeature || 'All features';
    for (const option of featureChoices) option.setAttribute('aria-pressed', String(option === choice));
    feature.open = false;
    featureSummary.focus();
    filter();
  });
}
for (const toggle of feature.querySelectorAll('.feature-toggle')) {
  toggle.addEventListener('click', () => {
    const children = document.getElementById(toggle.getAttribute('aria-controls'));
    children.hidden = !children.hidden;
    toggle.setAttribute('aria-expanded', String(!children.hidden));
  });
}
feature.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !feature.open) return;
  feature.open = false;
  featureSummary.focus();
});
document.addEventListener('click', event => {
  if (!feature.contains(event.target)) feature.open = false;
});
filter();
</script>
${renderDetails(details)}</body></html>`;
}

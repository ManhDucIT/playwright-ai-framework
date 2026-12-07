import type { TestRun } from './run-report';

export function renderDetails(runs: Record<string, TestRun>): string {
  const media = new Map<string, number>();
  const entries = Object.entries(runs).map(([id, run]) => [
    id,
    {
      ...run,
      attachments: run.attachments?.map((attachment) => {
        if (!attachment.file.startsWith('data:')) return attachment;
        const index = media.get(attachment.file) ?? media.size;
        media.set(attachment.file, index);
        return { ...attachment, file: `embedded:${index}` };
      }),
    },
  ]);
  const data = { runs: Object.fromEntries(entries), media: [...media.keys()] };
  return `
<main id="report-detail" hidden>
  <nav class="detail-nav" aria-label="Report navigation">
    <a id="back-to-runs" href="#">← Test runs</a>
  </nav>
  <header class="detail-header">
    <div><p id="detail-id" class="case-id"></p><h1 id="detail-title" tabindex="-1"></h1><div id="detail-tags" class="tags"></div></div>
    <span id="detail-result" class="status"></span>
    <dl class="run-meta">
      <div><dt>Run</dt><dd id="detail-run"></dd></div>
      <div><dt>Start time</dt><dd id="detail-start"></dd></div>
      <div><dt>Duration</dt><dd id="detail-duration"></dd></div>
      <div class="meta-file"><dt>Test file</dt><dd><code id="detail-file"></code></dd></div>
    </dl>
  </header>
  <div class="detail-grid">
    <section class="detail-card wide error-card" id="detail-errors-card" hidden aria-labelledby="detail-errors-title">
      <h2 id="detail-errors-title">Errors</h2><div id="detail-errors"></div>
    </section>
    <section class="detail-card wide" aria-labelledby="detail-steps-title">
      <h2 id="detail-steps-title">Test Steps</h2><div id="detail-steps"></div>
    </section>
    <section class="detail-card wide" aria-labelledby="detail-screenshots-title">
      <h2 id="detail-screenshots-title">Screenshots</h2><div class="gallery" id="detail-screenshots"></div>
    </section>
    <section class="detail-card" aria-labelledby="detail-traces-title">
      <h2 id="detail-traces-title">Traces</h2><div id="detail-traces"></div>
    </section>
    <section class="detail-card" aria-labelledby="detail-videos-title">
      <h2 id="detail-videos-title">Videos</h2><div id="detail-videos"></div>
    </section>
  </div>
</main>
<script id="report-run-data" type="application/json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script>${detailScript}</script>`;
}

const detailScript = String.raw`
const reportData = JSON.parse(document.getElementById('report-run-data').textContent);
const runList = document.getElementById('report-list');
const detailPage = document.getElementById('report-detail');
const detailTitle = document.getElementById('detail-title');
let returnFocus;
let listScroll = 0;

function element(tag, label, className) {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (className) node.className = className;
  return node;
}
function elapsed(ms) {
  return ms < 0 ? '—' : ms < 1000 ? '<1 s' : Math.round(ms / 1000) + ' s';
}
function appendSteps(steps, evidenceStep, evidence, prefix = '') {
  const list = element('ol', '', 'step-list');
  for (const [index, step] of steps.entries()) {
    const number = prefix + (index + 1);
    const hasEvidence = step === evidenceStep && evidence.length > 0;
    const item = element('li');
    const row = element(step.steps.length || step.error || hasEvidence ? 'summary' : 'div', '', 'step-row');
    row.append(element('span', number, 'step-number'), element('span', step.title), element('small', elapsed(step.duration)));
    if (step.error) row.classList.add('step-error');
    if (row.tagName === 'SUMMARY') {
      const expand = element('details');
      expand.append(row);
      if (step.error) expand.append(element('pre', step.error));
      if (step.steps.length) expand.append(appendSteps(step.steps, evidenceStep, evidence, number + '.'));
      if (hasEvidence) expand.append(renderStepEvidence(evidence));
      expand.open = Boolean(step.error || hasEvidence);
      item.append(expand);
    } else {
      item.append(row);
    }
    list.append(item);
  }
  return list;
}
function renderStepEvidence(attachments) {
  const evidence = element('div', '', 'step-evidence');
  for (const item of attachments) {
    const block = element('div', '', 'attachment-block');
    block.append(fileLink(item));
    if (item.preview) {
      const preview = element('details', '', 'attachment-preview');
      preview.append(element('summary', 'Preview'), element('pre', item.preview));
      block.append(preview);
    }
    evidence.append(block);
  }
  return evidence;
}
function reportSteps(run, evidence) {
  const steps = [...(run.steps || [])];
  const includesAssertion = step => step.category === 'expect' || step.steps.some(includesAssertion);
  let result = steps.find(step => step.title === 'Check the result') || steps.findLast(includesAssertion);
  if (!result && evidence.length) {
    result = { title: 'Check the result', duration: -1, steps: [] };
    steps.push(result);
  }
  return steps.length ? appendSteps(steps, result, evidence) : element('p', 'No test steps recorded.', 'empty');
}
function renderTraceSample(events) {
  const panel = element('div', '', 'trace-sample');
  panel.append(element('h3', 'Sample trace'));
  const timeline = element('ol', '', 'trace-events');
  const selection = element('div', '', 'trace-selection');
  selection.setAttribute('aria-live', 'polite');
  const buttons = [];
  function select(event, selected) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === selected));
    selection.replaceChildren(element('strong', event.action), element('p', event.detail));
  }
  for (const event of events) {
    const item = element('li');
    const button = element('button');
    button.type = 'button';
    button.append(element('span', event.time, 'trace-time'), element('span', event.action));
    button.addEventListener('click', () => select(event, button));
    buttons.push(button);
    item.append(button);
    timeline.append(item);
  }
  if (buttons.length) select(events[0], buttons[0]);
  panel.append(timeline, selection);
  return panel;
}
function fileLink(attachment, label = attachment.name) {
  const link = element('a', label, 'attachment-link');
  link.href = attachmentUrl(attachment);
  link.download = attachment.name === 'trace' ? 'trace.zip'
    : /^video\/[a-z0-9]+$/i.test(attachment.contentType) ? 'video.' + attachment.contentType.split('/')[1] : '';
  return link;
}
function attachmentUrl(attachment) {
  return attachment.file.startsWith('embedded:')
    ? reportData.media[Number(attachment.file.slice('embedded:'.length))]
    : attachment.file;
}
function setRegion(id, entries, placeholder, makeNode) {
  document.getElementById(id).replaceChildren(
    ...(entries.length ? entries.map(makeNode) : [element('p', placeholder, 'empty')]),
  );
}
function showRun() {
  const key = location.hash.slice(1);
  const run = Object.hasOwn(reportData.runs, key) ? reportData.runs[key] : undefined;
  if (!run) {
    const wasOpen = !detailPage.hidden;
    detailPage.hidden = true;
    runList.hidden = false;
    if (wasOpen) {
      document.getElementById('detail-videos').replaceChildren();
      window.scrollTo(0, listScroll);
      returnFocus?.focus({preventScroll:true});
    }
    return;
  }
  if (!runList.hidden) listScroll = window.scrollY;
  runList.hidden = true;
  detailPage.hidden = false;
  const statuses = {passed:'Passed', failed:'Failed', timedOut:'Timed out', interrupted:'Interrupted', skipped:'Skipped'};
  const result = document.getElementById('detail-result');
  result.textContent = statuses[run.status] || run.status;
  result.className = 'status ' + (run.status === 'passed' ? 'pass' : run.status === 'failed' ? 'fail' : 'review');
  const meta = {
    id:run.caseId, title:run.title, run: String(run.repeat + 1) + (run.retry ? ' · Retry ' + run.retry : ''),
    start:dateTime.format(new Date(run.start)), duration:elapsed(run.duration), file:'tests/' + run.file,
  };
  for (const [key, value] of Object.entries(meta)) document.getElementById('detail-' + key).textContent = value;
  const tags = [...new Set([run.project, ...(run.tags || []).map(tag => tag.replace(/^@/, ''))].filter(Boolean))];
  document.getElementById('detail-tags').replaceChildren(
    ...tags.map(tag => element('span', tag, 'tag ' + (tag === run.project || /^(ui|api|e2e)$/.test(tag) ? 'tag-project' : 'tag-test'))),
  );
  const errors = run.errors || [];
  document.getElementById('detail-errors-card').hidden = errors.length === 0;
  document.getElementById('detail-errors').replaceChildren(...errors.map(error => element('pre', error)));
  const attachments = run.attachments || [];
  const images = attachments.filter(item => item.contentType.startsWith('image/'));
  const traces = attachments.filter(item => item.name === 'trace');
  const videos = attachments.filter(item => item.contentType.startsWith('video/'));
  setRegion('detail-screenshots', images, 'No screenshots recorded.', item => {
    const figure = element('figure');
    const link = fileLink(item, '');
    const image = element('img');
    image.src = attachmentUrl(item);
    image.alt = item.name;
    image.loading = 'lazy';
    link.append(image);
    figure.append(link, element('figcaption', item.name));
    return figure;
  });
  setRegion('detail-traces', traces, 'No traces recorded.', item => {
    const block = element('div', '', 'attachment-block');
    block.append(fileLink(item, 'Download trace'));
    block.append(element('code', 'npx playwright show-trace <downloaded-trace.zip>'));
    return block;
  });
  setRegion('detail-videos', videos, 'No videos recorded.', item => {
    const video = element('video');
    video.controls = true;
    video.preload = 'metadata';
    video.src = attachmentUrl(item);
    if (images.length) video.poster = attachmentUrl(images[0]);
    video.setAttribute('aria-label', item.name);
    const block = element('div', '', 'attachment-block');
    block.append(video, fileLink(item, 'Download video'));
    return block;
  });
  if (run.sampleTrace?.length) document.getElementById('detail-traces').prepend(renderTraceSample(run.sampleTrace));
  const media = new Set([...images, ...traces, ...videos]);
  document.getElementById('detail-steps').replaceChildren(reportSteps(run, attachments.filter(item => !media.has(item))));
  window.scrollTo(0, 0);
  detailTitle.focus();
}
runList.addEventListener('click', event => {
  const link = event.target.closest('.run-link');
  if (link) returnFocus = link;
});
window.addEventListener('hashchange', showRun);
showRun();
`;

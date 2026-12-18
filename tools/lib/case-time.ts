import fs from 'node:fs';
import path from 'node:path';
import { ID_PATTERN } from './spec';

const budgetMs = 180_000;
interface Timing {
  startedAt: number;
  automateStartedAt?: number;
  reviewedAt?: number;
  scriptWrittenAt?: number;
  automateToScriptMs?: number;
  checkStartedAt?: number;
  verifiedAt?: number;
  finishedAt?: number;
  elapsedMs?: number;
  budgetMs?: number;
}

function fileFor(id: string) {
  if (!ID_PATTERN.test(id)) throw new Error('Expected one case ID for timing.');
  return path.join('reports', 'timing', id + '.json');
}

function load(file: string): Timing | undefined {
  if (!fs.existsSync(file)) return;
  try {
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Number.isSafeInteger(record?.startedAt) && !record.finishedAt) return record;
  } catch {
    console.warn('Ignoring invalid case timing file.');
  }
}

function save(file: string, timing: Timing) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(timing));
}

// Start on the first preflight process, even when analysis ran elsewhere.
// Re-running automate deliberately begins a new measurement for that invocation.
export function startAutomation(id: string, startedAt: number, reviewedAt = Date.now()) {
  const file = fileFor(id);
  const previous = load(file);
  const record = {
    startedAt: previous?.startedAt ?? startedAt,
    automateStartedAt: startedAt,
    reviewedAt,
  };
  save(file, record);
  console.log(`${id} | preflight + review ${reviewedAt - startedAt}ms`);
}

// The workflow writes the spec last. Use its actual save time, excluding the delay
// before verification, later healing and other cases written in the same group.
export function recordScriptWrite(id: string, script: string) {
  const file = fileFor(id);
  const timing = load(file);
  if (!timing?.automateStartedAt || !timing.reviewedAt || timing.scriptWrittenAt) return;
  const written = Math.round(fs.statSync(script).mtimeMs);
  if (written < timing.reviewedAt || written > Date.now() + 1) return;
  timing.scriptWrittenAt = written;
  timing.automateToScriptMs = written - timing.automateStartedAt;
  save(file, timing);
  console.log(`${id} | automate to script ${timing.automateToScriptMs}ms (before verification)`);
}

export function caseTime(
  id: string,
  stage: 'start' | 'preflight' | 'checking' | 'verify' | 'finish',
  now = Date.now(),
): void {
  const file = fileFor(id);
  if (stage === 'start') {
    save(file, { startedAt: now });
    console.log(`${id} | 180s budget from analysis through final validation, including pauses.`);
    return;
  }
  const timing = load(file);
  if (!timing) return;
  const elapsedMs = now - timing.startedAt;
  const result = elapsedMs > budgetMs ? 'OVER BUDGET' : 'within budget';
  console.log(`${id} | ${stage} | ${(elapsedMs / 1000).toFixed(1)}s / 180s | ${result}`);
  if (stage === 'preflight') return;
  if (stage === 'checking') {
    timing.checkStartedAt = now;
    delete timing.verifiedAt;
  }
  if (stage === 'verify') timing.verifiedAt = now;
  if (stage === 'finish') {
    Object.assign(timing, { finishedAt: now, elapsedMs, budgetMs });
    const { reviewedAt, checkStartedAt, verifiedAt, scriptWrittenAt } = timing;
    if (reviewedAt && checkStartedAt && verifiedAt) {
      const seconds = (ms: number) => (ms / 1000).toFixed(1) + 's';
      console.log(
        [
          `Analysis + approval ${seconds(reviewedAt - timing.startedAt)}`,
          `Exploration + implementation ${seconds((scriptWrittenAt ?? checkStartedAt) - reviewedAt)}`,
          ...(scriptWrittenAt ? [`Wait + rework ${seconds(checkStartedAt - scriptWrittenAt)}`] : []),
          `Last verification ${seconds(verifiedAt - checkStartedAt)}`,
          `Closure ${seconds(now - verifiedAt)}`,
        ].join(' | '),
      );
    }
  }
  save(file, timing);
}

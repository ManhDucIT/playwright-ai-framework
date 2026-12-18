import fs from 'node:fs';
import path from 'node:path';
import { ID_PATTERN } from './spec';

const budgetMs = 180_000;

// Keep only timing data in ignored reports. Scope preflight never starts or resets the clock.
export function caseTime(
  id: string,
  stage: 'start' | 'preflight' | 'verify' | 'finish',
  now = Date.now(),
): void {
  if (!ID_PATTERN.test(id)) throw new Error('Expected one case ID for timing.');
  const file = path.join('reports', 'timing', id + '.json');
  if (stage === 'start') {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ startedAt: now }));
    console.log(`${id} | 180s budget from analysis through final validation, including pauses.`);
    return;
  }
  if (!fs.existsSync(file)) return;
  let timing;
  try {
    timing = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    console.warn(`Ignoring invalid timing file for ${id}`);
    return;
  }
  const { startedAt, finishedAt, verifiedAt } = timing ?? {};
  if (finishedAt || !Number.isSafeInteger(startedAt)) return;
  const elapsedMs = now - startedAt;
  const result = elapsedMs > budgetMs ? 'OVER BUDGET' : 'within budget';
  console.log(`${id} | ${stage} | ${(elapsedMs / 1000).toFixed(1)}s / 180s | ${result}`);
  if (stage === 'verify') {
    fs.writeFileSync(file, JSON.stringify({ startedAt, verifiedAt: now }));
  }
  if (stage === 'finish') {
    fs.writeFileSync(file, JSON.stringify({ startedAt, verifiedAt, finishedAt: now, elapsedMs, budgetMs }));
  }
}

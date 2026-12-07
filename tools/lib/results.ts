import { STATUS, type CaseResult } from './testrail-client';

interface PwResult {
  status?: string;
  duration?: number;
  error?: { message?: string };
}
interface PwTest {
  status?: string;
  results?: PwResult[];
}
interface PwSpec {
  title: string;
  tests?: PwTest[];
}
interface PwSuite {
  specs?: PwSpec[];
  suites?: PwSuite[];
}
export interface PlaywrightJsonReport {
  suites?: PwSuite[];
}

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;
const ID_IN_TITLE = /\[([A-Za-z0-9-]+)\]/g;

function* walk(suites: PwSuite[] = []): Generator<PwSpec> {
  for (const s of suites) {
    yield* s.specs ?? [];
    yield* walk(s.suites);
  }
}

export interface CollectedResults {
  results: CaseResult[];
  /** IDs that are not TestRail numeric IDs (e.g. TC-DEMO-001): reported but not pushed. */
  ignored: string[];
}

/** Converts a Playwright JSON report to TestRail results. A failure beats a pass when an ID appears more than once. */
export function collectResults(report: PlaywrightJsonReport): CollectedResults {
  const byCase = new Map<number, CaseResult & { _ms: number }>();
  const ignored = new Set<string>();

  for (const spec of walk(report.suites)) {
    const ids = [...spec.title.matchAll(ID_IN_TITLE)].map((m) => m[1]);
    for (const id of ids) {
      const numeric = id.match(/^C(\d+)$/);
      if (!numeric) {
        ignored.add(id);
        continue;
      }
      const caseId = Number(numeric[1]);
      for (const t of spec.tests ?? []) {
        if (t.status === 'skipped') continue;
        const failed = t.status === 'unexpected';
        const last = t.results?.[t.results.length - 1];
        const ms = (t.results ?? []).reduce((a, r) => a + (r.duration ?? 0), 0);
        const prev = byCase.get(caseId);
        if (prev?.status_id === STATUS.failed && !failed) continue;
        const message = last?.error?.message?.replace(ANSI, '').slice(0, 500);
        byCase.set(caseId, {
          case_id: caseId,
          status_id: failed ? STATUS.failed : STATUS.passed,
          comment: failed
            ? `Automated run FAILED:\n${message ?? 'no error message'}`
            : t.status === 'flaky'
              ? 'Automated run passed after retry (flaky).'
              : 'Automated run passed.',
          elapsed: `${Math.max(1, Math.round(ms / 1000))}s`,
          _ms: ms,
        });
      }
    }
  }
  const results = [...byCase.values()].map(({ _ms, ...r }) => (void _ms, r));
  return { results, ignored: [...ignored].sort() };
}

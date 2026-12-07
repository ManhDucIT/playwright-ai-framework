export interface TestRailConfig {
  url: string;
  email: string;
  apiKey: string;
}

export interface TestRailStep {
  content: string;
  expected: string;
}

export interface TestRailCase {
  id: number;
  title: string;
  section_id: number;
  priority_id?: number;
  refs?: string | null;
  custom_preconds?: string | null;
  custom_steps_separated?: TestRailStep[] | null;
  custom_steps?: string | null;
  custom_expected?: string | null;
  custom_automation_type?: number | null;
}

export interface TestRailSection {
  id: number;
  name: string;
  parent_id: number | null;
}

export interface CaseResult {
  case_id: number;
  status_id: number;
  comment?: string;
  elapsed?: string;
}

export interface FetchResponseLike {
  ok: boolean;
  status: number;
  headers?: { get(name: string): string | null };
  text(): Promise<string>;
}
export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
) => Promise<FetchResponseLike>;

export const STATUS = { passed: 1, blocked: 2, retest: 4, failed: 5 } as const;

/** Minimal TestRail API v2 client (fetch based, injectable for tests). */
export class TestRailClient {
  private readonly base: string;
  private readonly auth: string;

  constructor(
    cfg: TestRailConfig,
    private readonly fetchImpl: FetchLike = fetch as unknown as FetchLike,
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {
    this.base = cfg.url.replace(/\/+$/, '');
    this.auth = 'Basic ' + Buffer.from(`${cfg.email}:${cfg.apiKey}`).toString('base64');
  }

  private async request<T>(method: 'GET' | 'POST', endpoint: string, body?: unknown): Promise<T> {
    const url = `${this.base}/index.php?/api/v2/${endpoint}`;
    for (let attempt = 0; ; attempt++) {
      const res = await this.fetchImpl(url, {
        method,
        headers: { Authorization: this.auth, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.status === 429 && attempt < 3) {
        const wait = Number(res.headers?.get('Retry-After') ?? 2) * 1000;
        await this.sleep(wait);
        continue;
      }
      const text = await res.text();
      if (!res.ok)
        throw new Error(`TestRail ${method} ${endpoint} failed: HTTP ${res.status} ${text.slice(0, 300)}`);
      return (text ? JSON.parse(text) : {}) as T;
    }
  }

  /** Handles both the legacy array response and the paginated (6.7+) object response. */
  private async paged<T>(endpoint: string, key: string): Promise<T[]> {
    const limit = 250;
    const all: T[] = [];
    for (let offset = 0; ; offset += limit) {
      const res = await this.request<unknown>('GET', `${endpoint}&limit=${limit}&offset=${offset}`);
      if (Array.isArray(res)) return res as T[];
      const obj = res as Record<string, unknown> & { _links?: { next?: string | null } };
      const items = (obj[key] as T[] | undefined) ?? [];
      all.push(...items);
      if (!obj._links?.next || items.length === 0) return all;
    }
  }

  getCase(caseId: number): Promise<TestRailCase> {
    return this.request('GET', `get_case/${caseId}`);
  }

  getCases(projectId: number, opts: { suiteId?: number; sectionId?: number } = {}): Promise<TestRailCase[]> {
    let ep = `get_cases/${projectId}`;
    if (opts.suiteId) ep += `&suite_id=${opts.suiteId}`;
    if (opts.sectionId) ep += `&section_id=${opts.sectionId}`;
    return this.paged<TestRailCase>(ep, 'cases');
  }

  getSections(projectId: number, suiteId?: number): Promise<TestRailSection[]> {
    return this.paged<TestRailSection>(
      `get_sections/${projectId}${suiteId ? `&suite_id=${suiteId}` : ''}`,
      'sections',
    );
  }

  addRun(
    projectId: number,
    p: { name: string; suiteId?: number; caseIds: number[] },
  ): Promise<{ id: number; url: string }> {
    return this.request('POST', `add_run/${projectId}`, {
      name: p.name,
      suite_id: p.suiteId,
      include_all: false,
      case_ids: p.caseIds,
    });
  }

  addResultsForCases(runId: number, results: CaseResult[]): Promise<unknown> {
    return this.request('POST', `add_results_for_cases/${runId}`, { results });
  }
}

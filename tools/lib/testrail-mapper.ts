import type { CanonicalSpec, Step } from './spec';
import { detectOpenQuestions, slugify } from './spec';
import type { TestRailCase, TestRailSection } from './testrail-client';

const PRIORITY: Record<number, CanonicalSpec['priority']> = {
  1: 'low',
  2: 'medium',
  3: 'high',
  4: 'critical',
};

const lines = (s?: string | null): string[] =>
  (s ?? '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);

/** Maps a TestRail case to the canonical spec. Never invents content: gaps become open_questions. */
export function caseToSpec(c: TestRailCase, baseUrl: string, section?: TestRailSection): CanonicalSpec {
  let steps: Step[] = [];
  if (c.custom_steps_separated?.length) {
    steps = c.custom_steps_separated.map((s) => ({
      action: s.content?.trim() ?? '',
      expected: s.expected?.trim() ?? '',
    }));
  } else if (c.custom_steps) {
    steps = lines(c.custom_steps).map((l) => ({ action: l.replace(/^\d+[.)]\s*/, ''), expected: '' }));
    const expected = (c.custom_expected ?? '').trim();
    if (expected && steps.length) steps[steps.length - 1].expected = expected;
  }

  const open = detectOpenQuestions(steps);
  const tags = [
    section ? slugify(section.name) : '',
    ...(c.refs ? c.refs.split(',').map((r) => r.trim()) : []),
  ].filter(Boolean);

  return {
    id: `C${c.id}`,
    source: 'testrail',
    source_ref: `${baseUrl.replace(/\/+$/, '')}/index.php?/cases/view/${c.id}`,
    title: c.title.trim(),
    type: 'unknown',
    priority: PRIORITY[c.priority_id ?? 2] ?? 'medium',
    tags,
    automatable: 'unknown',
    status: 'draft',
    open_questions: open,
    preconditions: lines(c.custom_preconds),
    steps,
    notes: [],
  };
}

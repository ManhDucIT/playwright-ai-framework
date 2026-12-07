import { z } from 'zod';
import { parseTxtCases, rawToSpec } from './txt-parser';

const text = z.string().trim().min(1);
const key = text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);
const refs = z.array(key).nonempty();
const retrieval = z
  .object({
    provider: z.enum(['jira', 'confluence', 'github', 'gitlab']),
    target: text,
    outcome: z.enum(['read', 'no-match', 'denied', 'unavailable', 'out-of-scope']),
    detail: text,
  })
  .strict();

const source = z
  .object({
    id: key,
    url: z
      .string()
      .url()
      .regex(/^https?:\/\//i),
    location: text,
    revision: text.optional(),
    finding: text,
  })
  .strict();

const evidence = z.discriminatedUnion('kind', [
  source.extend({ kind: z.literal('requirement') }),
  source.extend({ kind: z.literal('code'), revision: z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i) }),
  z.object({ id: key, kind: z.literal('confirmation'), finding: text }).strict(),
]);

export const featureDraft = z
  .object({
    feature: text,
    retrievals: z.array(retrieval).nonempty(),
    evidence: z.array(evidence),
    requirements: z.array(z.object({ id: key, rule: text, evidence: z.array(key) }).strict()),
    questions: z.array(
      z
        .object({
          id: key,
          question: text,
          context: text,
          affects: z.array(key),
          answerEvidence: key.optional(),
        })
        .strict(),
    ),
    cases: z.array(
      z
        .object({
          id: key,
          condition: text,
          requirements: refs,
          steps: z.array(refs).nonempty(),
          txt: text,
        })
        .strict(),
    ),
  })
  .strict();

export type FeatureDraft = z.infer<typeof featureDraft>;

function index<T extends { id: string }>(entries: T[], label: string): Map<string, T> {
  const result = new Map(entries.map((entry) => [entry.id, entry]));
  if (result.size !== entries.length) throw new Error(`Duplicate ${label} ID.`);
  return result;
}

export function validateDraft(draft: FeatureDraft, output: string, ready = false): void {
  const evidenceById = index(draft.evidence, 'evidence');
  const requirements = index(draft.requirements, 'requirement');
  index(draft.questions, 'question');
  index(draft.cases, 'case');

  function requireNormative(id: string): void {
    const item = evidenceById.get(id);
    if (!item || item.kind === 'code')
      throw new Error(`Expected requirement or confirmation evidence: ${id}.`);
  }

  function evidenceFor(id: string): string[] {
    const requirement = requirements.get(id);
    if (!requirement) throw new Error(`Unknown requirement: ${id}.`);
    return requirement.evidence;
  }

  for (const requirement of draft.requirements) {
    if (ready && !requirement.evidence.length) throw new Error(`Missing evidence for ${requirement.id}.`);
    requirement.evidence.forEach(requireNormative);
  }

  for (const question of draft.questions) {
    question.affects.forEach(evidenceFor);
    if (question.answerEvidence) requireNormative(question.answerEvidence);
    else if (ready) throw new Error(`Unanswered question: ${question.id}.`);
  }

  const covered = new Set<string>();
  for (const scenario of draft.cases) {
    const sources = new Set(scenario.requirements.flatMap(evidenceFor));
    const stepEvidence = new Set(scenario.steps.flat());
    for (const id of stepEvidence) {
      requireNormative(id);
      if (!sources.has(id))
        throw new Error(`Case ${scenario.id} cites evidence outside its requirements: ${id}.`);
    }
    for (const id of scenario.requirements) {
      if (!evidenceFor(id).some((ref) => stepEvidence.has(ref))) {
        throw new Error(`Case ${scenario.id} has no step evidence for ${id}.`);
      }
      covered.add(id);
    }
    validateCaseText(scenario.txt, `${output}/${scenario.id}.txt`, scenario.steps.length);
  }
  if (ready && (!draft.requirements.length || !draft.cases.length || covered.size !== requirements.size)) {
    throw new Error('Every requirement needs coverage before publishing a nonempty test suite.');
  }
}

export function validateCaseText(txt: string, file: string, steps: number): void {
  const parsed = parseTxtCases(txt);
  if (parsed.length !== 1 || parsed[0].id || !['ui', 'api', 'hybrid'].includes(parsed[0].type ?? '')) {
    throw new Error(`${file} must contain one case with Type ui, api or hybrid and a path-generated ID.`);
  }
  const labels = txt
    .split(/\r?\n/)
    .map((line) => line.match(/^(Priority|Tags|UI Sites|Preconditions):/)?.[1])
    .filter(Boolean);
  if (labels.join(',') !== 'Priority,Tags,UI Sites,Preconditions') {
    throw new Error(`${file} needs the Priority, Tags, UI Sites and Preconditions labels in order.`);
  }
  const spec = rawToSpec(parsed[0], file, 0);
  if (
    spec.open_questions.length ||
    spec.steps.length !== steps ||
    spec.steps.some((step) => !step.action || !step.expected)
  ) {
    throw new Error(`${file} needs one complete action and expected result per mapped step.`);
  }
}

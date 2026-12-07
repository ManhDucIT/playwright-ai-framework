/**
 * Test metadata helper: adds tags and the TestRail/case-ID annotation in one call.
 *   test('[C1234] user can log in', meta('C1234', 'smoke', 'ui'), async (...) => {...})
 * The ID in the title is what tools/testrail-push.ts and tools/coverage.ts read.
 */
export function meta(caseId: string, ...tags: string[]) {
  return {
    tag: tags.map((t) => (t.startsWith('@') ? t : `@${t}`)),
    annotation: { type: 'testrail', description: caseId },
  };
}

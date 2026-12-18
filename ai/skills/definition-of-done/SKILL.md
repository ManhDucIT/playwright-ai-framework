---
name: definition-of-done
description: 'The checklist an automated test must satisfy before it is considered done / ready for PR. Use before finishing any automation task and when reviewing.'
---

# Definition of done: automated test

- [ ] Spec exists, `open_questions` empty, status was `reviewed` before work started
- [ ] Mapping complete: each manual step/expected result -> an assertion (list it in the PR description)
- [ ] Title `[ID] ...` + `meta(ID, tags)`; spec file updated: `status: automated`, `automated_in`
- [ ] No locators in specs; locators follow `locator-strategy`; no sleeps; no hardcoded data/secrets
- [ ] Imports only from `src/fixtures` in specs; new pages/flows/clients registered as fixtures
- [ ] Data isolated and cleaned up; passes in parallel
- [ ] `npm run check` green. The `-- --case <ID> [<ID> ...]` form includes the full gate and three repetitions for every selected case in a compatible group.
- [ ] `npx playwright test <file> --repeat-each=3` green. For `.auth.spec.ts`, prepare the sessions once with `npm run auth:prepare`, then repeat the test with `--no-deps`.
- [ ] Passing state-changing UI tests include safe, full-viewport `Before` and `After` screenshots at meaningful checkpoints. Confirm both attachments in the run evidence. Read-only flows include a screenshot of the verified state.
- [ ] Negative/edge expectations from the spec covered; for API: status + contract + negative path
- [ ] Possible product bugs reported, not hidden

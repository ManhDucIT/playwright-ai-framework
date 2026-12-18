---
name: explore
description: 'Direct mode: inspect a live UI page and create specs and automated tests from it without an existing manual case.'
argument-hint: '<url-or-path> "<goal, e.g. guest checkout>"'
---

Explore and automate directly from the UI: $ARGUMENTS

1. Role `ui-explorer` (skill `playwright-mcp-exploration`): open the target (relative paths use `UI_BASE_URL`). Explore the goal; propose scenarios (happy path, validation, permissions, empty states) with _observed_ expected results.
2. Save each accepted scenario as a canonical spec: `specs/local/TC-<AREA>-NNN-<slug>.md`, `source: explore`, `source_ref: <url>`, `status: draft`, with real observed expectations; anything uncertain goes to `open_questions`. Run `npm run specs:validate`.
3. **Gate 1: show the scenario list and ask the human which to automate** and to confirm expectations (the product may be wrong; observed is not automatically correct).
For these direct, user-approved scenarios only, record the assessed type, automatable scope, analysis_status ready and status reviewed before implementation. Leave unresolved scenarios blocked. Manual imports still require separate analysis.

4. For approved ones use the path rule in `canonical-spec-format` for the new test files, then write and verify them as in steps 4–9 of `automate`. In direct mode, derive the path from the saved spec.
5. Remind the user these local IDs can later be created in TestRail and renamed to `C<id>` (skill `testrail-mapping`).

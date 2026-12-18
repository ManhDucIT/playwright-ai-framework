---
name: canonical-spec-format
description: 'Defines the canonical manual-case spec (specs/**/*.md) that sits between TestRail/txt and automated tests. Use when creating, reading, reviewing or updating a spec, or when deciding whether a spec is ready to automate.'
---

# Canonical spec format

Every manual case, whatever its origin, is stored as `specs/<local|testrail>/<optional feature folders>/<ID>-<slug>.md`.
Created by `npm run testrail:pull`, `npm run ingest:txt`, `explore` or `api-from-spec`. Use `specs/local/` for `source: explore`. Validate with `npm run specs:validate`.

```md
---
id: C1234 # C<number> for TestRail, PREFIX-NAME-123 for local
source: testrail # testrail | local | explore
source_ref: <url or file>
title: Login with valid credentials
type: ui # ui | api | hybrid | unknown   (set by test-analyst)
priority: high # low | medium | high | critical
tags: [smoke, auth]
# Optional for named websites. Preserve the user’s configured aliases.
# ui_sites: [backoffice, portal]
automatable: 'yes' # "yes" | partial | "no" | unknown   (set by test-analyst)
analysis_status: ready # ready | blocked (set by analyze, omitted until assessed)
status: draft # draft -> reviewed (approval, Gate 1) -> automated
automated_in: tests/ui/testrail/auth/C1234-login-with-valid-credentials.spec.ts # set when automated
open_questions: [] # MUST be empty before status != draft
---

## Preconditions

- ...

## Steps

| #   | Action | Expected |
| --- | ------ | -------- |
| 1   | ...    | ...      |
```

## Rules

- Normalisation is **lossless and never invents** steps or expectations. Gaps become `open_questions`.
- Route `.txt` inputs under `manual-cases/` to `specs/local/` with `source: local`, preserving their relative feature folders. A selected `.txt` outside `manual-cases/` blocks the import. Use `pull-testrail` for TestRail cases and preserve their original `C<number>` IDs in `specs/testrail/`.
- TXT cases can declare `UI Sites: backoffice, portal`. Ingest stores this as `ui_sites`. For an imported spec with multiple sites, validate supplied aliases in `analyze` and ask only about ambiguous site mappings. Resolve named URLs from `UI_BASE_URL_<SITE>`. Keep each site’s role or anonymous state in Preconditions, and identify the site in each action.
- For a manual case, `analyze` records clarifications and writes `analysis_status: ready` only after analysis passes. Automation preflight requires that marker, empty `open_questions`, and an automatable scope for every selected case. For partial automation, store the scope agreed with the user in `automation_scope`. `automate` records approval as `status: reviewed` before exploration. Re-run `analyze` when behavior or expected results change.
- For each new application test, copy the canonical spec path after `specs/` under `tests/ui/`, `tests/api/` or `tests/e2e/` for the `ui`, `api` or `hybrid` type. Replace `.md` with `.spec.ts`, or with `.auth.spec.ts` for browser cases that reuse setup sessions. For example, `specs/local/orders/checkout/TC-ORDER-001-checkout.md` becomes `tests/e2e/local/orders/checkout/TC-ORDER-001-checkout.auth.spec.ts` for an authenticated hybrid case.
- After automation set `status: automated` and record the actual repository-relative test file in `automated_in`.
- Keep the spec in sync with the test: if the test changes behaviourally, update the spec in the same PR.

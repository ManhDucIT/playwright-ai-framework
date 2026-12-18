---
name: manual-to-automation-rules
description: 'Rules for translating manual test steps and expected results into Playwright automation. Use when converting any spec/manual case into a test, or when reviewing whether a test faithfully covers a manual case.'
---

# Manual -> automation translation rules

1. **One expected result = at least one assertion.** Build a mapping table (step -> assertion) before writing code; the reviewer checks it.
2. **Vague expectations must be made concrete or escalated.** "Page loads correctly" -> assert URL + heading/landmark. "Looks good", "works fine", "appropriate message" -> cannot be asserted: add to `open_questions` and ask. Never guess message texts: read them from the spec or the live UI and say which.
3. **Preconditions are setup, not steps.** Satisfy them via API/fixtures/`storageState`, not UI clicking, unless they are the subject of the test.
4. **Do not merge or split manual cases** without telling the human. One spec -> one test (parametrise data-variants with a loop of separately titled tests).
5. **Not automatable / needs a human:** visual judgement, CAPTCHA, hardware, real e-mail/SMS, third-party flows without test hooks. Mark `automatable: partial|no` with the reason; automate the deterministic part only if the human agrees.
6. **Classify type:** `ui` (browser only), `api` (HTTP only), `hybrid` (API for setup/verification + UI). Prefer the lowest layer that still proves the requirement.
7. **Negative/boundary data** come from factories, not literals. Static expected texts come from the spec.
8. **Title and metadata:** `test('[ID] <behaviour in business words>', meta('ID', ...tags), ...)`. Tags from the spec plus `ui|api`.
9. Resolve technical details from project configuration and code. Group unresolved business decisions (missing expectations, conflicting steps, required data or roles) in one request. If the live app contradicts the spec, report the discrepancy and preserve the expectation.

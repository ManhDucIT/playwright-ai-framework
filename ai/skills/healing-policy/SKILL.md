---
name: healing-policy
description: 'What may and may not be changed when fixing a failing or flaky automated test. Use when a test fails, is flaky, or after the app UI changed.'
---

# Healing policy

Diagnose first: read the Playwright error, `trace.zip`/screenshot (`npx playwright show-trace`), and use the existing failed attempt. Reproduce with `--repeat-each=3 --workers=1` only if the evidence is insufficient.

**Allowed fixes**: locators (follow `locator-strategy`, verified against the live DOM), missing waits via web-first assertions, test-data collisions, fixture/cleanup issues, navigation/URL changes that the spec confirms.

**Forbidden**: weakening/removing/loosening assertions, changing expected texts to match the current behaviour without the spec saying so, `waitForTimeout`, `force: true`, `try/catch` swallowing failures, `test.skip`/`fixme` without human approval, retries to hide flakiness.

**If an assertion fails against the real app** -> classify as _possible product bug_: stop, collect evidence (expected from spec, actual, screenshot/trace path, request/response), and report. Let the human decide whether the product or the spec is wrong.

Limit: max 3 heal iterations per test, then report what was tried. Always re-run `npm run typecheck && npm run lint && npm run conventions` and `--repeat-each=3` afterwards.

---
name: push-results
description: 'Push the latest Playwright results (reports/results.json) to TestRail with a dry-run first.'
argument-hint: '[--run-id N | --create-run --suite N]'
---

Push results: $ARGUMENTS

Role `traceability-reporter`. 1) Confirm `reports/results.json` is fresh (ask whether to re-run tests if older than the last code change). 2) `npm run testrail:push -- --dry-run` and show the table plus skipped local IDs. 3) After explicit human confirmation run the real push with the given arguments. Never print the API key.

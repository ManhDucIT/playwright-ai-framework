---
name: testrail-mapping
description: 'How TestRail IDs, sections, priorities and results map to this repo, including pull and push behaviour. Use when working with TestRail data, test titles/IDs, or reporting results.'
---

# TestRail mapping

- TestRail case `1234` -> `pull-testrail` -> spec id `C1234` under `specs/testrail/` -> test title `[C1234] ...` and `meta('C1234', ...)`.
- Local (txt/explored) cases use `PREFIX-NAME-NNN` ids (e.g. `TC-LOGIN-001`). They are not pushed to TestRail until a numeric ID exists: after creating the case in TestRail, rename the id/file/title to `C<id>`.
- Priority: 1 low, 2 medium, 3 high, 4 critical. Section name becomes a tag. `refs` become tags.
- Pull is read-only (`npm run testrail:pull`). It never overwrites a spec whose status is not `draft` unless `--force`.
- Push (`npm run testrail:push`): reads `reports/results.json`; passed/flaky -> status 1, failed -> 5, skipped ignored. Use `--dry-run` first. Use a token with the minimum permissions; CI holds the secret.
- Never modify TestRail cases from AI. Propose changes as notes in the spec; a human applies them.

---
name: ingest-txt
description: 'Convert local .txt cases into canonical specs in specs/local/, mirroring feature folders under manual-cases/.'
argument-hint: '[manual-cases/<path>.txt | manual-cases/<folder>]'
---

Ingest manual cases from: $ARGUMENTS (default `manual-cases/`)

Act as the `case-normalizer` role:

1. Before reading or reformatting any case, run `npm run ingest:txt -- --check <path>`. Accept TXT files or folders anywhere under `manual-cases/`, including the root. Folder selection includes descendants. Report and stop on misplaced files or TestRail IDs. Use `pull-testrail` for TestRail cases.
2. If a valid local file needs reformatting, preserve its meaning and ask about missing steps or expectations. Run `npm run ingest:txt -- <path>` to write specs under `specs/local/` using the same relative feature folders. Quote paths with spaces. Stop on CLI failure.
3. Run `npm run specs:validate`.
4. Report written/kept specs and every open question. Suggest running the `analyze` workflow separately with the case ID or spec folder before automation.

---
name: ingest-txt
description: 'Convert local .txt cases directly under manual-cases/ into canonical specs in specs/local/.'
argument-hint: '[manual-cases/<name>.txt | manual-cases]'
---

Ingest manual cases from: $ARGUMENTS (default `manual-cases/`)

Act as the `case-normalizer` role:

1. Before reading or reformatting any case, run `npm run ingest:txt -- --check <path>`. Accept `manual-cases/` or `.txt` files directly inside it. Report and stop on misplaced files or TestRail IDs. Use `pull-testrail` for TestRail cases.
2. If a valid local file needs reformatting, preserve its meaning and ask about missing steps or expectations. Run `npm run ingest:txt -- <path>` to write specs under `specs/local/`. Quote paths with spaces. Stop on CLI failure.
3. Run `npm run specs:validate`.
4. Report written/kept specs and every open question. Suggest running the `analyze` workflow separately with the case ID or spec folder before automation.

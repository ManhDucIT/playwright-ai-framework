---
name: ingest-txt
description: 'Convert local .txt cases into canonical specs in specs/local/, mirroring feature folders under manual-cases/.'
argument-hint: '[manual-cases/<path>.txt | manual-cases/<folder>]'
---

Ingest manual cases from: $ARGUMENTS (default `manual-cases/`)

Act as the `case-normalizer` role:

1. Run `npm run ingest:txt -- <path>` once. It checks every input before writing, including recursive folder selections under manual-cases/. Quote spaces. Stop on misplaced inputs and use pull-testrail for TestRail IDs. Only reformat valid local inputs when necessary, preserving the author's words. Use --check for dry runs.
2. Run `npm run specs:validate` once and report written or kept specs and grouped gaps. Leave missing expectations for the separate analyze workflow. Suggest the imported IDs or folder.

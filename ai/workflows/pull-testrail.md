---
name: pull-testrail
description: 'Pull manual cases from TestRail and normalise them into canonical specs (specs/testrail).'
argument-hint: '<project-id> <suite-id> | --section <id> | --case C1234'
---

Pull TestRail cases for: $ARGUMENTS

1. Check `.env` has TESTRAIL_URL/EMAIL/API_KEY _set_ (do not print or read values; if missing, tell the user how to set them in `.env`).
2. Run `npm run testrail:pull -- <args>` (map positional ids to `--project`/`--suite`).
3. Act as the `case-normalizer` role: run `npm run specs:validate`, then report written/kept specs and all open questions.
4. Suggest the next step: the `analyze` workflow.

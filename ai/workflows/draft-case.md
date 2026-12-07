---
name: draft-case
description: 'Help the user write a local manual test case from notes or a conversation, then create and validate a .txt file under manual-cases/.'
argument-hint: '[description or pasted scenario]'
---

Draft a local manual case from: $ARGUMENTS

1. Collect a title, test type (UI, API, or hybrid), and an action and observable expected result for each step. Use the details already supplied and ask only for facts needed to make the scenario unambiguous. Never invent steps, expected results, accounts, or test data. Record credential variable names, never values. For a case already in TestRail, direct the user to `pull-testrail` with the original case ID.
2. Choose a descriptive filename from the title. Use the feature folder the user specified under `manual-cases/`, or the root of `manual-cases/` if none was specified. Use `npm run case:template -- <relative-path>` to obtain the current format, then fill it with the agreed content. Always keep the `Priority:`, `Tags:`, `UI Sites:`, and `Preconditions:` labels in that order. Fill each optional field only when the user supplied or confirmed its value. Otherwise write the bare label, with no value, placeholder, or default. For missing preconditions, put `Steps:` immediately after `Preconditions:`. Give the case a unique local ID if the user provides one. Otherwise leave the ID out so ingestion assigns it. If the filename already exists, preserve the existing file and choose a distinct filename unless the user requested an edit.
3. Read the saved TXT and verify that all four optional labels are present and that unspecified values are blank. Run `npm run ingest:txt -- --check <file>` to validate the draft without creating a spec. Resolve format errors and ask about any remaining open questions. Report the file path and suggest invoking `ingest-txt` with that path when the user is ready.

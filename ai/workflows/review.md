---
name: review
description: 'Independent review of the current changes against project conventions, step-to-assertion coverage and flakiness risks.'
argument-hint: '[files or git range; default: working tree diff]'
---

Review: $ARGUMENTS (default: current uncommitted changes)

Act as the `code-reviewer` role. Prefer a fresh sub-agent/context so the review is independent of the author.
Run `npm run check`, compare each changed test with its spec step by step, and output the verdict plus prioritised findings (`file:line: issue -> fix`). Do not edit files.

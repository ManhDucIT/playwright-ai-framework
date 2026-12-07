---
name: analyze
description: 'Analyse specs (type, automatability, ambiguity, reuse, duplicates), resolve open questions, and report automation readiness.'
argument-hint: '<case ID(s) | specs/local[/...] | specs/testrail[/...] | all>'
---

Analyse: $ARGUMENTS

Act as the `test-analyst` role. Delegate to the `test-analyst` sub-agent if your runtime supports it.

1. Resolve the scope with `npm run specs:scope -- analyze <target>` before reading each selected spec. The target can be one or more IDs, a folder under `specs/local` or `specs/testrail` at any depth, or `all`. Folder selection includes descendants. Quote a folder path with spaces.
2. Update `type`, `automatable`, `analysis_status`, `open_questions`, and `## Notes` (reuse map, duplicates). Use `analysis_status: ready` only after classification, successful analysis and no outstanding questions. For `partial`, record the agreed coverage in `automation_scope` before marking it ready. Use `analysis_status: blocked` for anything unresolved or not automatable. Preserve the original steps and expectations except for clarifications the user supplies. Leave `status` as it is. For multiple websites, record their configured aliases in `ui_sites` and clarify the start state or role per site, the shared business identifier, and any expected synchronization delay. Identify each step’s site from the case or the user’s clarification.
3. If there are open questions, ask the user only for the missing details. When they answer, resume analysis, record the answers in the spec, and remove only the questions those answers resolve. Reassess automatability and ask again only if questions remain.
4. Report a verdict per case. Tell the user they can run the `automate` workflow on the same ID list or folder once every selected case is ready, or select only the ready IDs. For `all`, suggest a folder or list of IDs. If a case is blocked, report its outstanding questions or why it cannot be automated.

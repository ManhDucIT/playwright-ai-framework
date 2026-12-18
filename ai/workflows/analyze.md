---
name: analyze
description: 'Analyse specs (type, automatability, ambiguity, reuse, duplicates), resolve open questions, and report automation readiness.'
argument-hint: '<case ID(s) | specs/local[/...] | specs/testrail[/...] | all>'
---

Analyse $ARGUMENTS as the test-analyst in this conversation. Use the role's decision rules. Keep analysis separate from automation.

1. Run `npm run specs:scope -- analyze --start <target>` once for the requested IDs, recursive folder under specs/local or specs/testrail, or all. Quote paths with spaces. This starts the 180s clock for a single case. Resume answers in place without restarting the clock. Read selected specs once and use the same-title and existing-test hints for a targeted reuse search across the selection.
2. Aim for 20s for a complete case. Classify and record the decision, reuse and overlap in one edit per spec. Do not open a browser, probe APIs or run the full quality gate during analysis. Preserve the steps and expectations except for explicit clarifications.
3. Ask zero questions for a complete case. Group all genuine blockers from the selection into one short message keyed by case and step. Ask a shared question once. Keep unanswered items blocked. Record answers and reassess just the affected cases. Only follow up on a remaining blocker.
4. Give a short verdict per case. Suggest the separate automate workflow for the ready IDs or folder. For all, suggest IDs or a folder. Never start automation here.

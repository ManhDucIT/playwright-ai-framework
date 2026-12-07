---
name: manual-test-design
description: Derive manual scenarios from confirmed requirements, choose coverage techniques, and map each expected result to applicable evidence.
---

# Design manual test cases

Use the applicable requirements, source evidence, confirmed user answers and open questions supplied by the calling workflow.

1. Map every applicable acceptance criterion to a testable requirement, one or more behavioral conditions and the cases covering them. Reuse stable requirement and scenario IDs when the same behavior is reviewed again. Record the exact coverage gap and affected conditions when a requirement is blocked.
2. Select techniques appropriate to the rule. Use equivalence classes and boundaries for limits, decision tables for combinations, state transitions for lifecycle rules, role-based coverage for permissions and targeted regression for affected integrations. Include positive, negative and boundary conditions when supported by the feature. Keep each case independently executable.
3. Specify the preconditions, relevant test data, action and observable outcome. Link each expected result to requirement or confirmation evidence in step order. Use code observations to identify relevant conditions or implementation discrepancies. Include exact messages, status codes and values only where confirmed.
4. Ask which rule applies when authoritative sources disagree. Preserve the required outcome and report the implementation discrepancy when code differs from a clear requirement. Record unanswered design questions with their impact in the dossier.
5. Hand off scenario IDs, conditions, coverage, steps and evidence references to the TXT author. Use the generated `draft-case` workflow as the format reference and the existing ingestion check for final TXT validation.

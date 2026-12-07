---
name: draft-from-feature
description: Research a feature from configured Jira, Confluence, GitHub or GitLab sources and draft traceable local manual test cases.
argument-hint: '<feature-url>'
---

Draft manual test cases for the feature URL in $ARGUMENTS. Follow `docs/FEATURE-DRAFTS.md` for setup and the dossier format. Read the generated `draft-case` workflow for the TXT format and reuse the existing ingestion check. Use the three stages below in order.

## Study requirements

Run `npm run feature -- resolve "<feature-url>"` with the user-provided URL as a literal argument. Use the resolved source configuration, dossier path and output directory. Report unsupported inputs and setup errors. On resume, read the existing dossier, retain confirmed answers and inspect the output directory before changing the case plan.

Read the generated `feature-requirements` supporting skill. Choose the research path from the resolved feature, existing dossier and available metadata before requesting large bodies or diffs.

- **Direct research.** Apply the skill in the main agent when the feature can be resolved with the starting source and a few focused reads. Switch to delegated research if ambiguity requires reading multiple long documents, following conflicting decisions, or tracing significant implementation across repositories or services. A project with multiple sources enabled may still have a simple feature.
- **Delegated research.** Use the staged assignments below for complex features. Start each assignment in fresh context when supported. Pass only its URL or sections, question IDs, scope, and relevant decision summaries.
- **Runtime fallback.** If a role or MCP operation is unavailable to a sub-agent, complete the affected assignments in the main agent using focused reads within the same scope. Record unresolved retrieval limits.

### Research assignments for complex features

1. **Read the feature and parent.** Assign `feature-requirements-researcher` the starting Jira or Git issue, or repository specification, and the relevant parent/epic. Split a large ticket or epic by artifact, fields, sections or decision-comment batches when the MCP tools support those reads. If starting from Confluence, assign the starting page to `feature-confluence-researcher` in read mode. Merge candidate rules into a small list of specific questions with stable IDs and affected rules.
2. **Resolve questions from linked Confluence material.** When the ticket and parent leave ambiguity and Confluence is enabled, assign the relevant linked pages to `feature-confluence-researcher` in read mode. Group assignments by shared page or tightly related question. For large pages, give workers named sections and track what remains to be examined. Ensure the content of relevant linked pages is covered across assignments. Use source excerpts for decisions and title or search snippets for navigation.
3. **Search for missing evidence.** If a relevant link is absent or linked material leaves a gap, run separate discovery assignments in configured spaces. Pass unresolved question IDs and search terms. Use discovery results to schedule focused page reads in fresh contexts. Keep a queue keyed by question, source and section to avoid duplicate reads. Run independent assignments concurrently within the runtime's capacity. Continue in follow-up batches when the MCP or context window limits a read. If no supported operation retrieves missing content, record that limitation and the affected questions.
4. **Trace code when relevant.** Pass `feature-code-tracer` a minimal feature summary, scoped GitHub/GitLab connections, rule IDs and trace leads. Start concurrently once it has enough information. Keep code observations distinct from confirmed requirements. Skip the tracer when Git sources are disabled or evidence shows no relevant code to inspect.
5. **Reconcile by question.** The main agent owns the dossier. Merge evidence by source, section and revision while preserving distinct findings and qualifiers. Check relevant contradictory passages and determine whether they describe different scopes or truly conflict. A question is resolved only when applicable evidence supports a specific decision. Keep a question open when an unread or inaccessible section could change its answer. On resume, reuse valid findings and assign only changed or unresolved material. Preserve confirmed user answers where still applicable.

When material questions remain after research, save the dossier, run `npm run feature -- validate "<feature-url>"`, and ask the user the outstanding questions. Continue with the same URL after receiving answers.

## Design test cases

Read the generated `manual-test-design` supporting skill and apply it to the dossier. Save any new material questions and ask the user before publication.

## Write and review manual test cases

Use the generated `draft-case` workflow as the TXT format reference. Put one complete TXT payload per scenario in the dossier with no explicit case ID, and match each step to its evidence in sequence. Run `npm run feature -- validate "<feature-url>"`.

Delegate the pre-publication review to one fresh `manual-case-reviewer` sub-agent when that role is available. Use fresh context without the conversation history when supported. Pass the dossier path, any specific existing case files requiring comparison and the review scope. Keep MCP transcripts out of the handoff. Wait for its verdict. If the runtime lacks the role or sub-agent support, read the generated reviewer instructions and apply them as a separate pass before publication. Resolve findings using the relevant sources or ask the user when facts are still missing. Revalidate and review revised cases before publishing.

When material questions and review findings are resolved, run `npm run feature -- publish "<feature-url>"` followed by `npm run ingest:txt -- --check "<output-folder>"`. Inspect the ingestion output for open questions even if the command succeeds. On rerun, compare research with the previous dossier and inspect retained/manual edits. If a published TXT differs, show the change and request review before modifying the existing file or accepting revised coverage. Reuse a scenario ID for the same condition. Report unmapped files and ask the user how to handle them.

Summarize coverage and review, link the dossier and output files, and report retrieval limits and discrepancies. Ingestion, analysis and Playwright automation are separate user-invoked workflows.

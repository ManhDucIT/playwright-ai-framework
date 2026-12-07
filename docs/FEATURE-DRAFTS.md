# Draft manual cases from a feature

The workflow starts with a URL and uses read-only MCP operations against the sources enabled for this clone. It produces local TXT cases for QA review and a dossier that ties each test condition and expected result to evidence.

## Set up a project

1. Copy `feature-sources.example.json` to `feature-sources.json`. Retain one or more of the four provider entries. Configure the base URL and allowed Jira projects, Confluence spaces or Git repo paths. Each provider entry names an MCP connection as exposed by the assistant. Use the relevant site, tenant or instance in that connection. Keep tokens in the MCP client's authentication configuration.
2. Include any application path in `baseUrl`. Atlassian Cloud Confluence typically uses `/wiki`. Use the full namespace of nested GitLab projects. A Jira project's custom field ID can go in `acceptanceCriteriaField`. `defaultRef` is optional for each Git provider. URLs and linked commits can describe different revisions from this default.
3. Connect the configured MCP servers in your AI host's MCP settings. Use scoped credentials and read/search tools. For Jira and Confluence on Cloud, use the [Atlassian MCP server](https://support.atlassian.com/atlassian-ai-gateway/docs/supported-tools). For Git, use the [GitHub MCP server](https://github.com/github/github-mcp-server) or [GitLab MCP server](https://docs.gitlab.com/user/model_context_protocol/mcp_server/), as applicable. Jira and Confluence may share a single connection name. Self-hosted instances need an MCP endpoint compatible with their host/version; verify available tool operations on that endpoint.
4. Use a representative feature to verify reads on every enabled connection. Check issue description, custom AC, parent/epic, links and comments, as applicable. For Confluence, verify scoped search and full page access. For Git repos, verify issue and changed-file reads, and a file read pinned to a commit in each relevant repo. Record missing operations as retrieval limits. Provider support in the resolver and a live connector's permissions or capabilities are checked separately.

## Start and resume

Run `$draft-from-feature <URL>` in Codex or `/draft-from-feature <URL>` in Claude Code or Copilot.

| Provider   | Supported starting URL (path relative to its base URL)                              |
| ---------- | ----------------------------------------------------------------------------------- |
| Jira       | `browse/APP-123`                                                                    |
| Confluence | `spaces/APP/pages/123/Title` or `pages/viewpage.action?pageId=123`                  |
| GitHub     | `org/repo/issues/123` or `org/repo/blob/ref/path-to-spec`                           |
| GitLab     | `group/subgroup/repo/-/issues/123` or `group/subgroup/repo/-/blob/ref/path-to-spec` |

Use the full page URL for Confluence short links. PR and MR links are research context. An unpinned specification file URL identifies a ref and path, so resume with the same input URL to keep the same dossier while checking for new revisions.

If the assistant asks open questions, answer in the chat and continue with the same feature URL. Review the coverage and expected results before running `ingest-txt`. Repo onboarding and the dossier are local to this clone. TXT output is under `manual-cases/` and follows the usual version control workflow.

## Workflow roles

`draft-from-feature` loads `feature-requirements` for source research and `manual-test-design` for coverage and expected results. It uses the existing `draft-case` workflow as the TXT format reference.

For a feature that needs a few focused reads, the main agent researches directly. When the feature requires substantial document review, reconciliation of conflicting decisions or tracing across services, it delegates research in fresh contexts when supported:

| Role                              | Scope and handoff                                                                                                                                                                                                |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feature-requirements-researcher` | Reads the assigned issue, parent/epic or repository specification. Returns rule candidates, evidence, linked pages and questions that need further research.                                                     |
| `feature-confluence-researcher`   | Searches for candidate pages or reads assigned pages and sections. Returns evidence and any unread material per question. Separate discovery and reading assignments keep large results out of a single context. |
| `feature-code-tracer`             | Traces related behavior in configured GitHub and GitLab repositories. Returns commit-pinned file locations, observed behavior, coverage leads and trace gaps.                                                    |
| Main agent                        | Reconciles findings by question, checks disputed evidence and designs the manual cases.                                                                                                                          |

The workflow reads relevant linked Confluence material before searching configured spaces for unresolved questions. It divides large documents by section where MCP supports partial reads and tracks any unread sections. Search snippets help locate pages. Decisions use the actual source passages. Independent reads can run in parallel, while the code tracer starts once it has enough leads. The main agent receives concise findings tied to question IDs and records gaps in the dossier so the next run can pick up the missing reads.

Projects can name their own MCP connections, so the research roles use tools from the active runtime and follow the read/search scope in `feature-sources.json`. Verify during onboarding that the selected runtime exposes those connections to the research roles. If delegated access is unavailable, the main agent performs the affected scoped reads and records any remaining gap.

Before publication, the workflow hands one feature dossier to the read-only `manual-case-reviewer` in a fresh context when the runtime supports it. The reviewer checks each expected result against its cited evidence and reports unsupported behavior or missing coverage. The parent workflow resolves findings and publishes. If delegation is unavailable, the parent applies the same review checklist in a separate pass. Review through the workflow before using the publication CLI. The CLI validates structure and coverage links.

## Dossier and CLI

`npm run feature -- resolve "<URL>"` returns the stable feature ID, normalized URL, enabled connection scopes and paths. The assistant saves the dossier under `.feature-drafts/`. The JSON fields are defined in [feature-draft.ts](../tools/lib/feature-draft.ts).

| Field          | Contents                                                                                                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feature`      | Resolved feature URL                                                                                                                                                             |
| `retrievals`   | Provider, target, outcome and detail for reads and searches                                                                                                                      |
| `evidence`     | Stable ID and finding. Requirement or code evidence also includes URL, location and revision when available. Code requires a commit SHA. A user confirmation records the answer. |
| `requirements` | Stable ID, testable rule and list of supporting requirement or confirmation evidence IDs                                                                                         |
| `questions`    | ID, decision needed, research context, affected requirement IDs and optional `answerEvidence`                                                                                    |
| `cases`        | Stable ID used as the TXT filename, test condition, requirement IDs, TXT content in `txt` and one list of evidence IDs in `steps` per TXT step, in the same order                |

`npm run feature -- validate "<URL>"` checks references and case structure, including during research. A dossier with unanswered questions can have an empty `cases` array. `npm run feature -- publish "<URL>"` requires answered questions and a case for each requirement. It preserves existing TXT files and reports differences for review. Follow with `npm run ingest:txt -- --check "<output-folder>"`. QA should check that each cited source supports the actual expected result.

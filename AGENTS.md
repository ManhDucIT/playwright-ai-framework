# AGENTS.md: Playwright + AI automation framework

**Codex** and **GitHub Copilot in VS Code** read this file directly. **Claude Code** reads it via `CLAUDE.md`. It holds the non-negotiable rules.
The `ai/` directory is maintained as the source for `npm run ai:sync`. During normal project work, load instructions from the generated files listed below. Read or edit `ai/` directly only when the user asks to maintain the AI configuration itself.

## What this project is

TypeScript + Playwright Test project for **Web UI** and **API** automation. Manual cases come from TestRail
and `.txt` files, are normalised into **canonical specs** (`specs/`), reviewed by a human, then automated.
Each clone configures its targets in `.env` or process variables. UI uses `UI_BASE_URL` by default and `UI_BASE_URL_<SITE>` for named sites. API uses `API_BASE_URL`. Hybrid uses both UI and API configuration. See `docs/START-NEW-PROJECT.md` for onboarding.

## Commands

| Task                       | Command                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| Run all UI+API tests       | `npm test` (`test:ui`, `test:api`, `test:smoke`)                                            |
| Write a new public UI case after review and live exploration | `npm run automate:write -- <ID>` with verified JSON on stdin (see automate workflow) |
| Run one test               | `npx playwright test -g "TC-APP-001"`                                                       |
| Full local quality gate    | `npm run check` (tsc + eslint + conventions + spec validation + ai sync check + unit tests) |
| Verify reviewed cases      | `npm run check -- --case TC-APP-001 [TC-APP-002 ...]` (same project and session setup)        |
| Convert local txt to specs | `npm run ingest:txt -- [manual-cases/<name>.txt]`                                           |
| Create a local TXT template | `npm run case:template -- [filename]`                                                     |
| Pull from TestRail         | `npm run testrail:pull -- --project <id> --suite <id>`                                      |
| Push results to TestRail   | `npm run testrail:push -- --run-id <id>`                                                    |
| Coverage matrix            | `npm run coverage`                                                                          |
| Prepare browser sessions   | `npm run auth:prepare`                                                                      |
| Regenerate AI assets       | `npm run ai:sync` (after editing anything in `ai/`)                                         |

## Architecture (layers, top depends on bottom, never the reverse)

`tests/*.spec.ts` -> `src/flows` -> `src/ui/pages|components` and `src/api/clients` -> `src/core`
Fixtures (`src/fixtures/index.ts`) wire everything together. Data comes from `src/data/*` factories.

## Non-negotiable rules

1. **Locators only in page objects/components** (`src/ui/**`). Spec files never call `page.locator/getBy*`.
2. Locator priority: `getByRole` > `getByLabel` > `getByTestId` > `getByText` > CSS. **No XPath.** Never invent a locator: take it from the live DOM (Playwright MCP) or existing code.
3. **No `waitForTimeout`/sleeps.** Use web-first assertions (`await expect(locator).toBeVisible()`).
4. Spec files import `test`/`expect` from `src/fixtures`, never from `@playwright/test`.
5. Every test title starts with the case ID: `[C1234] ...` (TestRail) or `[TC-XXX-001] ...` (local), and uses `meta(id, ...tags)`.
6. Page objects may only assert state guards (`expect*Loaded()`); business assertions live in tests.
7. **No hardcoded credentials/secrets/URLs/data.** Use `src/core/env.ts` and `src/data/*` factories. Tests must be isolated and parallel-safe; clean up data they create.
8. API: typed clients + zod schemas; assert status, body contract and at least one negative path.
9. UI tests set up state through API/`storageState` when possible, and verify through the UI.
10. Every manual step's **expected result** maps to at least one assertion. Do not drop or weaken assertions to make a test pass.

## AI behaviour rules (important)

- **Never guess expected results.** If a manual case is ambiguous or incomplete, add it to `open_questions` in the spec and ask the human. Do not automate a spec with unresolved `open_questions`. Resolve implementation choices from the project. Ask only about missing business requirements and group related questions in one message.
- **Gate manual-case automation before any work.** `analyze` records answers and `analysis_status: ready` for cases that pass analysis. `automate` checks the whole selected ID list or folder and starts only if all selected specs pass. Keep analysis a separate user-invoked workflow. Record `status: reviewed` before exploring ready drafts. The explicit `automate` workflow uses `specs:scope -- automate --review` for this. Without `--review`, preflight stays read-only.
- **Never go TestRail/txt -> spec.ts directly.** Always pass through `specs/<source>/<ID>-*.md` (canonical format, see skill `canonical-spec-format`).
- Reuse before creating: search existing page objects, flows, fixtures and factories first.
- When a freshly written test fails against the real app, you may fix locators/waits/data. If an **assertion** fails, report a _possible product bug_ with evidence; do not change the assertion to match the bug.
- Use the target URLs configured in `.env` or process variables for the requested inspection and automation. For browser work resolve the requested site aliases with `npm run ui:resolve` and stay within the configured targets and any authorized login redirects. Do not infer the environment from the domain or require a separate registration. Use the accounts and data intended for the test. Do not read, print or commit secrets or session files.
- Use regular `.spec.ts` files for public UI, login and signup. Use `.auth.spec.ts` for browser cases that consume a session produced by the `setup` project. Store legacy states by role under `.auth/`. For named UI sites use `sitePage` and `saveSiteSession` with separate states per site, target URL and role. App-specific auth belongs in the app's fixtures and setup, and public suites must stay independent of it.
- After editing code run `npm run typecheck && npm run lint && npm run conventions`; new tests must pass `--repeat-each=3`. For an application case, `npm run check -- --case <ID>` satisfies all of these checks in one run. Reuse the results for the same revision.
- `npm ci` and `npm install` generate local AI assets through `postinstall`. If install scripts were skipped, run `npm run ai:sync` before invoking AI workflows.
- After maintaining the AI sources, run `npm run ai:sync` to regenerate the files below.

## Generated instructions

| Runtime | Workflow file | Supporting guide | Role instructions |
| --- | --- | --- | --- |
| Claude Code | `.claude/commands/<name>.md` | `.claude/skills/<name>/SKILL.md` | `.claude/agents/<role>.md` |
| Codex | `.agents/skills/<name>/SKILL.md` | `.codex/guides/<name>/SKILL.md` | `.codex/agents/<role>.toml` (`developer_instructions`) |
| GitHub Copilot | `.github/skills/<name>/SKILL.md` | `.github/skills/<name>/SKILL.md` | `.github/agents/<role>.agent.md` |

When a workflow or role names a supporting skill, read its guide for your runtime. In Codex, also consult `.codex/guides/README.md` to select relevant guides for work outside a workflow. If a needed generated file is missing, run `npm run ai:sync` before using it.

## Workflows (invoke by name)

In Claude Code and GitHub Copilot chat, use `/automate C1234`. In Codex chat, use `$automate C1234`. Use the same command prefix when suggesting a follow-up workflow in chat.
`pull-testrail`, `draft-case`, `draft-from-feature`, `ingest-txt`, `analyze`, `setup-auth`, `automate`, `explore`, `api-from-spec`, `review`, `heal`, `push-results`, `coverage`.
If your runtime has no sub-agent support, read its generated role instructions and perform each role yourself in sequence.

## Definition of done

See skill `definition-of-done`. In short: spec reviewed, test written per conventions, `npm run check` green, 3x repeat green, spec updated to `status: automated` with `automated_in`.

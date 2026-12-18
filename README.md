# AI-Native Playwright Automation Framework for Modern Quality Engineering Framework - Transform Manual Testing into Intelligent Automation at Scale

An reusable AI-powered Playwright Automation Framework that revolutionizes the entire software testing lifecycle that combines AI-driven test generation, intelligent execution, and continuous TestRail synchronization into a single end-to-end testing ecosystem.

✅ **Automated Manual-to-Automation Transformation**: Ingests manual test cases from TestRail or any other sources, converting them into executable Playwright automation scripts that are ready to run immediately.

✅ **Human-in-the-loop**: Accelerates the entire testing lifecycle while keeping QA engineers in full control through review, refinement, and approval checkpoints whenever needed.

✅ **The blueprint for automation success**: Brings any website, API, or business workflow, and start building automated quality assurance from a framework that is ready from day one without complex setup exercise.

✅ **One Idea. One Conversation. Fully Defined Test Cases**: Shares a few business scenarios with AI and get standardized, high-quality, automation-ready manual test cases in seconds.

✅ **Fully Automated Execution and Reporting**: From test generation and execution to evidence collection, result validation, and status updates, the entire testing process is streamlined into a single AI-powered workflow.

✅ **Test More - Deliver Faster - Scale Quality**: Reduces manual scripting effort while dramatically increasing test coverage, execution speed, and release confidence.

✅ **One Framework. Any AI Coding Assistant**: Comes with a built-in AI workflow - specialized AI agents team - governed by rigorous automation standards, enabling seamless collaboration with GitHub Copilot, Claude Code, Codex coding assistant.

✅ **Pluggable Manual Test Sources**: TestRail is only the default source of truth. Any other manual test sources can be built and plugged into.

# Supported Coding Agents:

- GitHub Copilot
- Claude Code
- Codex

# Requirements:

- Use Node.js 20 or newer
- Has one of above AI Coding Agents installed

## How to start:

1. Clone the repository, check the template, create your local configuration, and install Chromium.

   ```bash
   npm ci
   npm run check
   npm run env:init
   npm run install:browsers # Optional - only required for UI and Hybrid tests
   ```

   - `npm ci` installs the exact dependency versions and automatically generates AI skills, workflows, and agent roles.
   - `npm run check` checks TypeScript, lint, standards, specs and verifies that the framework is ready before you add your first application test.
   - `npm run env:init` creates environment configuration file from the pre-defined template if not existing.
   - `install:browsers` installs Chromium for testing projects that automates UI or Hybrid tests (Safely ignorable for API testing projects).

2. Open `.env` and provide all required configuration values.

## Start with the first test case:

🟩 **<ins>Stage 1<ins>**: Prepare and ingest manual test case:

The project is pre-configured to work with the below consistent template:

```
# <ID : Title>
Type: <ui | api | hybrid>
Priority: <critical | highest | high | medium | low | lowest | blank>
Tags: <tags separated by comma | blank>
UI Sites: <name of sites in case multi-sites testing | blank>
Preconditions:
Steps:
1. <Action> => <Expected result>
```

#### For creating a manual test case:

- Start with one of the below ways:

  | Method          | Details                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
  | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Manual creation | Create a .txt file, place it at any sub-folder with any suitable nested folder level in `manual-cases/` folder.<br>Its name presents the target test case name. Ex: manual-cases/orders/create-order.txt.<br><br>**Ensure** that the body of the .txt file must exactly match with above template.                                                                                                                                                                                                                          |
  | From template   | Use command `npm run case:template -- orders/create-order.txt` to generate the templated test case.<br>Fill in data as instructed in the file.<br><br>(Use a path relative to `manual-cases/`)                                                                                                                                                                                                                                                                                                          |
  | With AI         | Start with any supported AI coding agent by `draft-case` command:<br>- Claude / Github Copilot: `/draft-case [TEST_CASE_ID] : [TEST_CASE_TITLE] [DESCRIPTION]`<br>- CodeX: `$draft-case [TEST_CASE_ID] : [TEST_CASE_TITLE] [DESCRIPTION]`<br><br>Then, collaborate with AI in the chat session to construct the test case<br><br>(Replace TEST_CASE_ID with any unique ID for the target test case, TEST_CASE_TITLE with a dedicated title, DESCRIPTION with some first insight about the target test case with test steps) |

- Send `ingest-txt` to any supported AI coding agent:
  - Claude / Github Copilot: `/ingest-txt manual-cases/orders/create-order.txt`
  - CodeX: `$ingest-txt manual-cases/orders/create-order.txt`

  The importer validates the selected paths and inputs, indexes matching specs once per import and skips byte-identical files. It reports missing expectations together so they can be addressed during analysis.

  The importer mirrors each feature folder in the output. For example, `manual-cases/orders/payment/checkout.txt` produces specs in `specs/local/orders/payment/`. Pass a folder such as `manual-cases/orders` to import every TXT file in that subtree.

#### For manual test cases stored in TestRail:

Send `pull-testrail` to any supported AI coding agent:

- Claude / Github Copilot: `/pull-testrail [DESCRIBE_WHAT_TO_PULL]`
- CodeX: `$pull-testrail [DESCRIBE_WHAT_TO_PULL]`

  (**Ex**: $pull-testrail Pull all cases of session 1)

What it does?

- Automatically fetch test case from TestRail
- Directly normalise them into canonical spec checking for validity of the spec .md file
- Suggest next action if everything is OK.<br><br>

🟩 **<ins>Stage 2<ins>**: Analyze and consolidate test case:

Send `analyze` to any supported AI coding agent:

- Claude / Github Copilot: `/analyze [TEST_CASE_ID]`
- CodeX: `$analyze [TEST_CASE_ID]`

It also support to work with multiple test cases or a whole folder of test cases.

What it does?

- Immediately execute a dedicated review on canonical test specs to check for structural problems such as duplicate IDs; it does not perform the AI analysis itself.
- Classify it as UI, API, or hybrid; assess whether it is automatable; identify ambiguous expectations, missing data, reusable code, and overlapping cases.
- Update the spec with the findings. A case becomes analysis_status: ready only when questions are resolved and any partial automation scope is agreed. Otherwise, it is marked blocked. The workflow leaves the case’s status unchanged.
- Report the verdict. Complete cases need no confirmation. Group missing business requirements in one message and resolve technical choices from the project.
- Suggest next action if everything is OK.

A case is marked ready only when the analysis passes and there are no unresolved questions. Partial automation needs an agreed automation_scope; unresolved or non-automatable cases are marked blocked.<br><br>

🟩 **<ins>Stage 3<ins>**: Turn analyzed canonical specs into Playwright tests:

Send `automate` to any supported AI coding agent:

- Claude / Github Copilot: `/automate [TEST_CASE_ID]`
- CodeX: `$automate [TEST_CASE_ID]`

What it does?

- **Preflight**: Checks the entire selection using specs:scope in automate mode. Every selected case must be analyzed and ready, with no open questions; partial cases need an agreed scope. If any case is blocked, the whole batch stops before changes or exploration.
- **Approval**: A successful invocation approves ready drafts and changes them to reviewed. Already automated cases are skipped.
- **Explore and implement**: Inspects the configured application or API, reuses existing framework code where possible, and writes tests and supporting components. Each expected result must map to an assertion.
- **Execute - Verify - Review**: Runs quality checks and each new test three times, captures evidence, and reviews the changes. Failed assertions are reported as possible product bugs, not weakened to make tests pass.
- **Finish**: After all checks pass, updates the spec to status: automated, records automated_in, and produces a HTML run report.<br><br>

### Timing and verifying one case

In Codex, run `$analyze TC-APP-001`, review the result and then invoke `$automate TC-APP-001`. Claude Code and Copilot use the same names with a slash. The workflows handle the commands below.

| Stage | What runs |
| --- | --- |
| Analysis | `npm run specs:scope -- analyze --start TC-APP-001` starts a new clock for a single selected spec. It lists existing tests, matching titles and candidate paths for reuse. |
| Approval | `npm run specs:scope -- automate --review TC-APP-001` checks the whole selection and required targets, then records review for ready drafts. Omit `--review` for read-only preflight. |
| Implementation | For a new single-page, public default-site case with role locators and open/click steps, the agent can pass the verified mapping on stdin to `npm run automate:write -- TC-APP-001`. Other cases use inline authoring. |
| Verification | `npm run check -- --case TC-APP-001` runs the full gate and verifies the implemented case. For named sessions append the relevant setup files, e.g. `tests/setup/portal.setup.ts`. |
| Completion | After review and a passing run, the workflow updates the spec and runs `npm run specs:validate -- --finish TC-APP-001`. |

The 180-second target covers elapsed time from the analysis command to final validation, including AI work and pauses between commands. Import and initial skill loading happen before the clock starts. An overrun is reported separately from test correctness. Timing data stays in `reports/timing/<ID>.json`. Resume clarifications without restarting the timer. A completed run reports time through review approval, exploration and implementation, the final verification and closure. Earlier fixes and failed attempts count toward elapsed time before the final verification.

Each successful `automate --review` starts a separate measurement for every eligible ID, even when analysis ran elsewhere. `automateToScriptMs` runs from startup of the Node preflight process through the test file save. It excludes chat routing, initial skill loading, npm startup and verification. Save supporting code first and the finished test last. The UI writer records the save immediately. For inline edits the first case check samples the test file modification time, so any edits before that check are included. Unchanged older tests have no measurement. Later verification attempts preserve the recorded time. For a batch all IDs share the same start, including time spent on earlier cases.

The independent checks run concurrently. TypeScript and ESLint reuse local caches. The selected application test starts after the static checks pass, while unit tests can finish in their own output directory. Each variant must pass three times with zero retries. The latest table is in `reports/index.html`. Individual attempts, including failures, remain under `reports/verification/<ID>/run-*/`. Running `npm run check` without arguments still runs the full local gate without application tests.

### Verifying a group

After explicit automation approval and implementation, verify independent cases that use the same Playwright project and session setup together. For example, the following runs the full gate once and executes each selected case three times.

```sh
npm run check -- --case TC-APP-001 TC-APP-002 TC-APP-003
```

The command rejects mixed projects, missing tests, unresolved specs and drafts before launching tests. For named sessions append only the required setup paths. A group shares setup and a Playwright invocation. Every selected ID and variant must have three passing repetitions without retries. Each group keeps its evidence under `reports/verification/batch/run-*/`, with per-case metadata under `reports/verification/<ID>/runs.json`. The current HTML table includes the whole group. Use `npm run report:table -- <IDs...>` only to merge separate runs.

## More Advanced Setups:

### Reuse a logged-in session

- Ensure site(s) login account(s) are declared in .env file:

  | Test sites                                    | Fields to put in .env                                                                                                                                                                                          |
  | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | 1 website with 1 account                      | `UI_BASE_URL`<br>`UI_LOGIN_USERNAME`<br>`UI_LOGIN_PASSWORD`                                                                                                                                                    |
  | 1 website with >1 accounts according to roles | `UI_LOGIN_[ROLE_NAME]_USERNAME`<br>`UI_LOGIN_[ROLE_NAME]_PASSWORD`                                                                                                                                             |
  | 2 websites (Ex: backoffice, portal)           | `UI_BASE_URL_[SITE_1_NAME]`<br>`UI_BASE_URL_[SITE_2_NAME]`<br>`UI_LOGIN_[SITE_1_NAME]_USERNAME`<br>`UI_LOGIN_[SITE_1_NAME]_PASSWORD`<br>`UI_LOGIN_[SITE_2_NAME]_USERNAME`<br>`UI_LOGIN_[SITE_2_NAME]_PASSWORD` |

- Send `setup-auth /[URL_PATH_SEGMENT_TO_LOGIN_SCREEN] [Tell AI about supported sites and roles]` to any AI coding agent.<br>
  It will setup and execute the login flow. If everything is OK, `.auth/default.json` or `.auth/[ROLE].json` or `.auth/[SITE]/default.json` or `.auth/[SITE]/[ROLE].json` will be generated at `auth/` folder.

  **<ins>Tips<ins>**: If this session storage state .json file is deleted or the session is expired, run below command on terminal to create and cache a new login session:

  ```
  npm run auth:prepare -- tests/setup/[SITE].setup.ts
  ```

## Draft manual cases from a feature

Use `$draft-from-feature <URL>` in Codex to study requirements and draft local manual TXT cases. Each project can enable Jira, Confluence, GitHub or GitLab in any combination. See [feature drafting setup and workflow](docs/FEATURE-DRAFTS.md).

## Generated AI files

`ai/` is the versioned source maintained for `ai:sync`. During normal work, assistants read their auto-generated copies.

Run `npm run ai:sync` after pulling or editing changes to `ai/`, or after an install with `--ignore-scripts`. It syncs all three harnesses by default, including when called by `postinstall`.

To select harnesses, pass `--harness` followed by one or more of `claude`, `codex`, and `copilot`, separated by commas. (The same option scopes `ai:check`. `npm run check` checks all three harnesses)

```bash
npm run ai:sync -- --harness codex
npm run ai:sync -- --harness claude,copilot
npm run ai:check -- --harness copilot
```

## Main repository map

| Path                      | Purpose                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `manual-cases/`           | Local TXT files grouped by feature folders.                                      |
| `specs/{local,testrail}/` | Canonical Markdown specs and analysis status, one file per case.                     |
| `tests/{ui,api,e2e}/`     | Generated or maintained application tests.                                           |
| `tests/setup/`, `.auth/`  | Application login setup code and generated local session files.                      |
| `tests/unit/`             | Tests for framework tooling that run without a target application.                   |
| `src/`, `tools/`          | Runtime building blocks and CLI tooling.                                             |
| `ai/`                     | Source workflows, skills, and agent roles. Run `npm run ai:sync` after changes here. |

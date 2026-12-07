---
name: automate
description: 'Automate previously analyzed specs by case ID(s) or a recursive local/TestRail spec folder.'
argument-hint: '<case ID(s) | specs/local[/...] | specs/testrail[/...]>'
---

Automate specs: $ARGUMENTS

Read AGENTS.md and the skills `manual-to-automation-rules`, `definition-of-done` first.

1. **Select and check the entire batch before doing any automation.** Run `npm run specs:scope -- automate <target>` as a read-only preflight. Accept one or more IDs or one folder under `specs/local` or `specs/testrail`, including every descendant. Quote paths with spaces. `automate all` is unsupported. Import missing specs separately. Never run `analyze` or edit analysis fields from this workflow.
2. **Readiness and approval (Gate 1)**: a nonzero preflight exit blocks the entire batch. Report blocked rows as a Markdown table with case ID, spec, reason, and next action. Suggest running the `analyze` workflow separately with the blocked case ID. For a missing or invalid URL, name the variable to fix in `.env` and retry the `automate` workflow. Stop before status changes, exploration, code edits, or tests. After a successful preflight, the invocation approves the ready drafts in scope. Report and skip already automated cases. Set each remaining draft to `reviewed` before its exploration, then execute steps 3–9 for each eligible case sequentially. Cases that encounter a problem after preflight can be reported independently. Pause dependent cases if they share a blocker.
3. **Explore** (role `ui-explorer`, or `api-analyst` for API/hybrid parts): walk the spec in the real app / probe the API. For `ui_sites`, run `npm run ui:resolve -- <site> [<site> ...]` and explore the specified steps on their respective sites. Without named sites, use `npm run ui:resolve` for UI exploration. The configured URL is the target for the requested flow. If a login case names credential environment variables, follow the `playwright-mcp-exploration` guide and use that account source in an authorized Playwright process for submit and post-login inspection. Reuse the business identifier produced at the source site for assertions on the destination site. If real behaviour contradicts the spec, stop and ask.
4. **Write** (role `automation-engineer`): mapping table -> reuse search -> page objects/clients -> flows -> factories -> fixtures -> spec file. Use only locators from the exploration report. Use the preflight’s **Test path stem** for each new test file, followed by `.spec.ts` or `.auth.spec.ts` for a browser case that loads a setup session. Reuse or update an existing implementation for the same case ID instead of creating a duplicate. For named UI targets, declare the spec’s `ui_sites` in `test.use({ uiSites: [...] })` and use `sitePage(site)` for an anonymous site, or `sitePage(site, { role })` for a prepared session. Build each site’s page objects with the returned page. A case that consumes any setup session uses `.auth.spec.ts`. Use `screenshotEvidence` for full-viewport checkpoints and pass the relevant site `Page` for named targets.
5. **Verify**: run `npm run typecheck && npm run lint && npm run conventions`, then run the case three times in its matching project (`api`, `ui-chromium`, `ui-chromium-auth`, `e2e`, or `e2e-auth`). Set `--retries=0` so a failed repetition produces one failed attempt. Use full evidence so passing browser runs retain trace and video alongside named test steps and checkpoints. Check the screenshot attachments for passing UI runs against the `definition-of-done` guide. Keep the run metadata and artifacts in `reports/verification/<ID>/`. For `.auth.spec.ts`, prepare the stated accounts first with `npm run auth:prepare`. For a named case pass only the setup file paths for sites whose saved sessions the test uses, such as `npm run auth:prepare -- tests/setup/backoffice.setup.ts tests/setup/portal.setup.ts`. Add `--no-deps` to the repeated case run so the repeats share the prepared states without rewriting them. Replace the placeholders with the case ID and project name:

   ```bash
   verify_dir="reports/verification/<ID>"
   PLAYWRIGHT_EVIDENCE=full \
     PLAYWRIGHT_RUN_REPORT_DIR="$verify_dir" \
     PLAYWRIGHT_JSON_OUTPUT_FILE="$verify_dir/results.json" \
     PLAYWRIGHT_JUNIT_OUTPUT_FILE="$verify_dir/junit.xml" \
     npx playwright test -g "<ID>" --project="<project>" --repeat-each=3 --retries=0 --output "$verify_dir/test-results"
   ```

6. **Heal** (role `healer`, policy `healing-policy`, max 3 loops). An assertion failing against the real app = possible product bug: report, do not weaken. After any fix, repeat step 5 for the final version. Report intermittent failures found across the three repetitions.
7. **Review** (role `code-reviewer`, ideally a separate sub-agent/context): fix blockers.
8. **Close**: run `npm run check`. Once the checks and all required runs pass, set `status: automated` and `automated_in`, then validate the spec. Include the assertion mapping, files changed, and possible product bugs. For a batch, summarize outcomes in one table keyed by case ID. Do not push to TestRail or commit unless asked.
9. **Share the run table**: after processing the selected cases, run `npm run report:table -- <ID> [<ID> ...]` once with the IDs that produced verification data during this invocation. It writes `reports/index.html`. Share its absolute Markdown file link. The table uses the existing verification attempts and links each visible run to its Playwright evidence. Keep failed attempts and retries available, including when a retry passes. If no case ran, report the blocker. Leave opening the report to the user.

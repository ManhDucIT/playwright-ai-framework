---
name: playwright-mcp-exploration
description: 'How to explore a live web UI with the Playwright MCP server to collect real locators, URLs, states and messages. Use when automating a UI case or creating tests directly from the UI.'
---

# Exploring a live UI (Playwright MCP)

Tools (names may vary by version): `browser_navigate`, `browser_snapshot` (accessibility tree, **preferred over screenshots**), `browser_click`, `browser_type`, `browser_fill_form`, `browser_wait_for`, `browser_network_requests`, `browser_take_screenshot`.

### Login with configured credentials

When the spec names credential variables, use that source for both exploration and the final test, even if the page displays demo credentials. Use MCP to verify the login form while signed out. Submit the form and inspect the result in an authorized headless Playwright process that loads the named variables through the repo's runtime configuration. If the explorer cannot execute the process, hand the verified form evidence to the workflow coordinator for this step. Keep credential values out of chat, tool arguments, and output. Disable trace, screenshots, video, and action logs for this login probe. Report only sanitized observations needed for the spec. If the variables are missing or the runtime is unavailable or denied, report the specific blocker and keep the spec's credential source.

Procedure

1. Get variable names from `.env.example`. Use `npm run ui:resolve` for the default URL or `npm run ui:resolve -- <site> [<site> ...]` for specs with `ui_sites`. Start at the configured URL. Continue in the same page through sequential steps and navigate again only when required by the scenario. Follow the case precondition. Stay signed out for public, login and signup cases unless the case specifies otherwise. For authenticated cases, use the stated role and the approved test login or test session. Read credentials through the app's runtime config and keep them out of output.
2. Reuse the accessibility snapshot returned by an MCP action. Request `browser_snapshot` only for missing or stale evidence. Fill related fields together when intermediate states are outside the case. For actions in the Playwright runtime, inspect the resulting state there. Record the role and accessible name of each relevant element, the URL after the action, visible expected results and any `data-test*` attribute.
3. Capture **real** expected texts/states for the assertions and compare with the spec: if they differ, stop and add an `open_question` (do not silently adopt the app's behaviour).
4. Inspect `browser_network_requests` when needed for API setup, verification or diagnosis. Avoid a separate network dump after every action.
5. Keep one concise per-step record of locators in priority order, URL, assertion candidates, API calls and timing risks. During automation, carry these observations into the assertion map. For standalone exploration, return the record to the user.
6. Stay on the configured targets and any authorized login redirects. Do not delete/modify real data. Close the browser when finished.

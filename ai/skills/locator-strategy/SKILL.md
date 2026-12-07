---
name: locator-strategy
description: 'Locator rules for Playwright page objects (priority order, forbidden patterns, handling missing test ids). Use when creating or changing page objects/components, exploring a UI, or healing selector failures.'
---

# Locator strategy

Priority (use the first that is unique and stable):

1. `getByRole(role, { name })`: mirrors what users/assistive tech see
2. `getByLabel`, `getByPlaceholder`
3. `getByTestId` (configured attribute in `playwright.config.ts`, currently `data-test`)
4. `getByText` (only for static, unique, non-i18n text)
5. CSS (scoped, semantic). **Last resort** and add a comment why.

Forbidden: XPath, `nth()` on unstable lists without a scoping parent, `:nth-child` chains, auto-generated class names, absolute DOM paths, `force: true`.

Practices

- Locators are `readonly` properties of page objects/components; dynamic ones are small methods (e.g. `rowFor(name)`).
- Scope inside repeating widgets: `list.filter({ hasText })` / `getByRole('row', { name })` then drill in.
- Take locators from the **live accessibility snapshot** (Playwright MCP `browser_snapshot`) or the real DOM. Never from memory or by guessing.
- If nothing stable exists, record a `data-testid` request for developers in the spec's Notes and use the best available locator meanwhile.
- Reusable UI fragments (header, modal, table) become components in `src/ui/components`.

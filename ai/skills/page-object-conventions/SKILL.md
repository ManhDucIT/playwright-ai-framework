---
name: page-object-conventions
description: 'How to write page objects, components, flows and fixtures in this repo. Use when adding or changing anything under src/ui, src/flows or src/fixtures.'
---

# Page objects, components, flows, fixtures

- **Page object** (`src/ui/pages/<name>.page.ts`): extends `BasePage`; declares `path`, locators, intent-level actions (`loginWith`, `addToCart`) and **state guards** `expectLoaded()` / `expect<State>Loaded()`. No business assertions, no test data, no `waitForTimeout`.
- **Component** (`src/ui/components`): reusable fragment (header, modal, table). Receives `Page` (or a root `Locator`) in constructor.
- **Flow** (`src/flows`): multi-page business operation (`CheckoutFlow.purchase`). Composes page objects/API clients, takes them via constructor. No locators.
- **Fixture** (`src/fixtures/index.ts`): the only DI mechanism (no base test class). Register each new page/flow/client there. Specs only import from it.
- Naming: `XyzPage`, `XyzComponent`, `XyzFlow`, files `xyz.page.ts`. Methods are verbs; locators are nouns.
- Return values: actions return `Promise<void>` (or the next page object only if navigation is guaranteed). Do not leak `Page` to specs.
- Reuse first: grep before creating. Extending an existing page object beats a near-duplicate.
- Public UI, login and signup use regular `.spec.ts` files and can explicitly select `ANONYMOUS`. Authenticated UI or hybrid cases that consume saved state use `.auth.spec.ts`. Implement app-specific `tests/setup/*.setup.ts` only when needed. Save a separate `.auth/` state per role from a fresh context, and select the role's state in the spec or app fixture.

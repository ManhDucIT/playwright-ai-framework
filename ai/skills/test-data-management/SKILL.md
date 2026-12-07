---
name: test-data-management
description: 'Rules for test data, isolation, parallel safety and cleanup. Use when a test needs users, records, files or any data, or when tests are flaky due to shared state.'
---

# Test data

- Generate with factories (`@faker-js/faker`) in `src/data`. Overridable defaults: `buildX(overrides)`.
- Each test creates its own data and never depends on another test's data or execution order (`fullyParallel` is on).
- Static reference users come from env via `src/data/users.ts`. Never put credentials in code, specs or prompts.
- Create data through the API (fast) and register cleanup in a fixture teardown; teardown must never throw.
- Avoid mutating shared accounts' settings; if unavoidable, create a dedicated user per worker.
- Expected texts from the manual case are constants in the test; random values only for inputs that do not affect the expectation.

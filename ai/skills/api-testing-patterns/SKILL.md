---
name: api-testing-patterns
description: 'Patterns for API tests (typed clients, zod contract validation, positive/negative coverage, cleanup). Use when writing or reviewing anything under src/api or tests/api, or generating API tests from OpenAPI.'
---

# API testing patterns

- One client class per API area in `src/api/clients`, extending `BaseApiClient`. Methods return the raw `APIResponse` so tests can assert status; use `parseBody(res, zodSchema)` for contract-checked bodies.
- Schemas in `src/api/schemas` (zod). If an OpenAPI file exists, generate types with `npm run api:types` and keep zod schemas aligned with it.
- Cover the happy path (status, contract and business values) and applicable negative cases from the spec. Use the documented status for authentication, permissions, validation and not-found cases. Add boundary and idempotency cases where the spec calls for them.
- Verify persistence by reading back via another endpoint, not only the write response.
- Data: factories (`src/data/*.factory.ts`), unique per test; clients track created resources and the fixture removes them on teardown.
- Use the application's documented API authentication. Public endpoints use an unauthenticated request context. For reusable tokens, a worker-scoped fixture can cache them by role and API origin. Keep secrets in environment configuration.
- Assert on volatile fields such as timestamps or generated IDs only as far as their documented contract requires.
- Confirm unknown behaviour on the configured test environment and record any contract discrepancy before choosing an assertion.

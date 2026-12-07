---
name: api-from-spec
description: 'Generate API tests from an OpenAPI/Swagger file for one tag/endpoint group: specs, typed client, zod schemas, tests.'
argument-hint: '<openapi-file> <tag-or-path-prefix>'
---

Generate API automation from: $ARGUMENTS

1. Role `api-analyst`: read the OpenAPI file, list endpoints in scope, design cases (happy, auth, validation, not-found, persistence), probe the real test environment to confirm behaviour, write canonical specs under `specs/local/` (`source: explore`).
2. If types are wanted: `npm run api:types` (needs `openapi/openapi.yaml`).
3. **Gate 1:** present the case list + open questions; wait for approval.
4. Role `automation-engineer` with skill `api-testing-patterns`: client + zod schemas + factories + fixtures + one new test file per case in `tests/api/local/`, mirroring the canonical spec path as described in `canonical-spec-format`.
5. Verify, heal, review and close as in `automate` steps 5-8.

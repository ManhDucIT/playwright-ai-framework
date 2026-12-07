---
name: heal
description: 'Diagnose and fix a failing or flaky test (locators/waits/data) without weakening assertions; report possible product bugs.'
argument-hint: '<test file or test title>'
---

Heal: $ARGUMENTS

Act as the `healer` role and follow skill `healing-policy`. Reproduce with `npx playwright test <target> --workers=1 --repeat-each=3`, inspect trace/screenshots, classify the cause, fix only what is allowed (max 3 iterations), re-verify with `npm run check`. If an assertion contradicts the app, stop and report a possible product bug with evidence.

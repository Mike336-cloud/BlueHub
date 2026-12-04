---
trigger: always_on
description: Testing, static verification, and phase acceptance standards for BlueHub.
---

# Testing Rules

1. **Verify Every Change:** Run TypeScript typechecking (`tsc --noEmit`), linting, and relevant automated tests after changes. Never claim a feature works without observing passing checks.
2. **Financial & Security Priority:** Write unit tests for deterministic financial/analytics calculations, CSV parser validation, and permission checks, plus integration tests for RBAC, IDOR prevention, and data isolation across businesses.
3. **End-to-End Coverage:** Verify full user journeys (business onboarding -> records -> CSV import -> analytics -> AI/readiness report -> sharing controls -> investor discovery -> connection request -> owner response) before declaring prototype completion.
4. **Honest Reporting:** Report exact commands run, scopes tested, and any remaining limitations or skipped checks accurately.


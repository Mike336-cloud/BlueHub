---
name: quality-assurance
description: >-
  Run static checks, unit/integration/API tests, end-to-end business and
  investor workflows, security isolation verification, and production builds.
  Use at the end of every phase and throughout Phase 9.
---

# Quality Assurance Skill

## When to Use
- At the end of any development phase to verify acceptance criteria.
- During Phase 9 full end-to-end integration and security verification.

## Required Inputs
- Running PostgreSQL database with current migrations and seed data.
- Workspace code across `packages/shared`, `apps/api`, and `apps/web`.

## Step-by-Step Procedure
1. Run static verification across the monorepo:
   - `pnpm -r typecheck`
   - `pnpm -r lint`
2. Run automated tests:
   - `pnpm --filter @bluehub/shared test` (if present)
   - `pnpm --filter @bluehub/api test`
   - `pnpm --filter @bluehub/api test:e2e`
3. Verify security and isolation invariants:
   - Unauthenticated access to protected routes returns `401`.
   - Cross-role and cross-business access attempts return `403`.
   - Investors cannot access private financial records without an active `DataShareGrant`.
   - CSV import rejects malformed rows with explicit row errors.
4. Exercise the full Phase 9 end-to-end workflow (business registration -> sector profile -> records -> CSV -> analytics -> AI summary -> readiness report -> sharing controls -> investor registration -> discovery -> connection request -> owner response).
5. Run production builds (`pnpm -r build`).
6. Update `docs/IMPLEMENTATION_PLAN.md` with verified status and accurately report commands and results.

## Files It May Modify
- Test suites (`apps/api/test/**`, `apps/api/src/**/*.spec.ts`, `apps/web/src/**/*.test.*`)
- Bug fixes in `apps/**` or `packages/**`
- `docs/IMPLEMENTATION_PLAN.md`

## Validation Requirements
- Zero TypeScript errors, zero lint errors, all executed tests passing, and clean production builds.

## Expected Outputs
- Verified test report listing exact commands, scope, counts, and any known limitations.

## Completion Criteria
- Every acceptance criterion for the current phase passes without skipped or relaxed security assertions.

## Failure and Recovery Procedure
- **Test or build failure:** Capture the failing output, diagnose root cause (schema drift, missing env var, auth bug, type mismatch), fix the source, and re-run the full verification command.


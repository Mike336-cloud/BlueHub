---
name: backend-development
description: >-
  Implement NestJS modular monolith modules, DTOs, guards, Prisma services,
  CSV/analytics pipelines, Swagger docs, and automated unit/integration tests.
  Use for Phases 2, 3, 6, 8 backend work.
---

# Backend Development Skill

## When to Use
- Creating or extending NestJS modules under `apps/api/src/` (`/api/v1/*`).
- Implementing authentication, RBAC guards, business profiles, records, CSV import, analytics, discovery, permissions, connections, opportunities, or admin endpoints.

## Required Inputs
- Endpoint contracts from `docs/API_SPECIFICATION.md` and authorization rules from `docs/SECURITY_MODEL.md`.
- Shared schemas/types in `packages/shared`.
- Current Prisma schema and generated client.

## Step-by-Step Procedure
1. Review `docs/API_SPECIFICATION.md` and `docs/SECURITY_MODEL.md` for the target module.
2. Add or update shared Zod schemas/types/constants in `packages/shared` if needed.
3. Implement module structure (`*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/*.dto.ts`, guards/policies).
4. Enforce ownership, role (`BUSINESS_OWNER`, `INVESTOR`, `ADMIN`), and `DataShareGrant` checks inside services/guards—never trust client-supplied ownership IDs.
5. Keep deterministic calculations (revenue, expenses, surplus, trends, completeness) in pure, unit-tested TypeScript functions.
6. Wrap multi-entity writes and audit log writes in `prisma.$transaction`.
7. Add `@nestjs/swagger` decorators and register the module in `AppModule`.
8. Write unit tests (`*.spec.ts`) and API/integration tests covering happy paths, validation errors, RBAC denials, and cross-business isolation.
9. Update `docs/API_SPECIFICATION.md` with implemented endpoints.

## Files It May Modify
- `packages/shared/src/**`
- `apps/api/src/**`
- `apps/api/test/**`
- `docs/API_SPECIFICATION.md`

## Validation Requirements
- `pnpm --filter @bluehub/api typecheck`
- `pnpm --filter @bluehub/api lint`
- `pnpm --filter @bluehub/api test`
- `pnpm --filter @bluehub/api build`

## Expected Outputs
- Working, documented `/api/v1` endpoints with strict validation and authorization.
- Passing unit and integration test suites.

## Completion Criteria
- All acceptance criteria for the module pass without regressions.
- Swagger OpenAPI spec loads cleanly and accurately documents request/response shapes.

## Failure and Recovery Procedure
- **Prisma type mismatch:** Re-run `prisma generate` after schema edits and rebuild `@bluehub/shared`.
- **Auth/IDOR test failure:** Trace guard execution order and verify business membership / `DataShareGrant` predicates before returning data.


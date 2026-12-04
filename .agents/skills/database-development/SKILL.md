---
name: database-development
description: >-
  Design relational entities, update the Prisma schema, create and run
  PostgreSQL migrations, maintain idempotent synthetic seed data, and verify
  referential integrity. Use during Phase 1 and whenever schema changes occur.
---

# Database Development Skill

## When to Use
- Designing or modifying PostgreSQL tables, indexes, enums, or relationships via Prisma.
- Creating migrations, writing or updating synthetic seed scripts, or resetting local dev databases.

## Required Inputs
- Requirements and entity specifications from `docs/DATABASE_DESIGN.md` and `docs/SECURITY_MODEL.md`.
- Running PostgreSQL instance configured in `DATABASE_URL`.

## Step-by-Step Procedure
1. Read `docs/DATABASE_DESIGN.md` and `apps/api/prisma/schema.prisma`.
2. Update `schema.prisma` with normalized relational models, foreign keys, indexes, and validated JSONB metadata fields where sector extensibility requires it.
3. Format and validate schema: `pnpm --filter @bluehub/api prisma format && pnpm --filter @bluehub/api prisma validate`.
4. Generate and apply migration: `pnpm --filter @bluehub/api prisma migrate dev --name <descriptive_name>`.
5. Generate Prisma Client: `pnpm --filter @bluehub/api prisma generate`.
6. Update idempotent seed logic (`apps/api/prisma/seed.ts`) ensuring all demonstration data carries `isDemoData: true` and uses realistic Kenyan coastal counties and `KES` currency.
7. Run seed (`pnpm --filter @bluehub/api db:seed`) and verify row counts and constraints.
8. Update `docs/DATABASE_DESIGN.md` and `docs/DECISIONS.md` to reflect schema changes.

## Files It May Modify
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/**`
- `apps/api/prisma/seed.ts`
- `apps/api/package.json` (db scripts)
- `docs/DATABASE_DESIGN.md`, `docs/DECISIONS.md`

## Validation Requirements
- `prisma validate` exits 0.
- `prisma migrate dev` / `prisma migrate status` reports schema in sync with zero pending migrations.
- Seed script succeeds repeatedly (idempotent) and populates sectors, demo businesses, financial records, investors, opportunities, and permissions.

## Expected Outputs
- Versioned SQL migration files under `apps/api/prisma/migrations/`.
- Typed Prisma Client usable by `apps/api`.
- Populated demonstration database ready for API development.

## Completion Criteria
- Database starts and accepts connections.
- All prototype sectors and future sector extensibility are supported without schema rewrites.
- Documentation matches the implemented schema.

## Failure and Recovery Procedure
- **Migration drift or failed dev migration:** Inspect migration SQL, fix schema/SQL cleanly, or in development run `pnpm --filter @bluehub/api prisma migrate reset` (never in production).
- **PostgreSQL connection refused:** Verify PostgreSQL service or Docker container status and `DATABASE_URL` credentials in `.env`.


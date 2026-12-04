---
name: deployment-readiness
description: >-
  Verify production environment configuration, database migration safety,
  production builds, security posture, backup considerations, and setup
  documentation. Use during Phase 10 before any deployment approval.
---

# Deployment Readiness Skill

## When to Use
- Preparing the prototype for staging or production deployment in Phase 10.
- Auditing environment configuration, secrets hygiene, and operational runbooks.

## Required Inputs
- Passing Phase 9 QA checks.
- `.env.example`, `docker-compose.yml`, Prisma migrations, and `README.md`.

## Step-by-Step Procedure
1. Audit `.env.example` and code references to confirm every required environment variable is documented with safe defaults and zero hardcoded secrets.
2. Verify `.gitignore` excludes `.env`, `node_modules`, build outputs, and local database volumes.
3. Test clean production builds for `@bluehub/shared`, `@bluehub/api`, and `@bluehub/web`.
4. Verify non-interactive migration flow (`prisma migrate deploy`) against a clean database.
5. Review `docs/SECURITY_MODEL.md`: confirm Argon2id, HTTP-only cookies, CORS allowlist, rate limiting, file upload limits, and sanitized error responses are active in production mode.
6. Document deployment steps, migration runbook, health checks, and PostgreSQL backup/restore strategy in `README.md` and `docs/`.
7. Never deploy or push to remote environments without explicit user approval.

## Files It May Modify
- `README.md`, `.env.example`, `docker-compose.yml`
- `docs/**`

## Validation Requirements
- `pnpm -r build` succeeds with `NODE_ENV=production`.
- `prisma migrate status` and `git status` are clean of tracked secrets.

## Expected Outputs
- Verified deployment checklist, updated `README.md`, and documented backup/migration procedures.

## Completion Criteria
- Application builds and runs in production configuration locally without manual hacks.

## Failure and Recovery Procedure
- **Missing env validation on startup:** Add explicit startup schema validation in `apps/api` config module so missing production secrets fail fast with clear error messages.


---
name: project-bootstrap
description: >-
  Initialise the BlueHub monorepo workspace, verify runtime dependencies,
  configure root tooling (pnpm, TypeScript, ESLint, Prettier, Docker Compose),
  and establish living documentation templates. Use during Phase 0 or when
  onboarding a new workspace package.
---

# Project Bootstrap Skill

## When to Use
- Initializing a clean BlueHub workspace or adding a new package under `apps/` or `packages/`.
- Verifying local toolchain compatibility (Node.js LTS, pnpm, Docker Compose, PostgreSQL).

## Required Inputs
- Target monorepo layout (`apps/web`, `apps/api`, `packages/shared`, `docs/`).
- Confirmed runtime versions and environment variables template (`.env.example`).

## Step-by-Step Procedure
1. Inspect the workspace directory and `git status` to avoid overwriting existing work.
2. Verify Node.js, pnpm, Docker Compose, and PostgreSQL availability.
3. Initialize Git (if absent) and create root `.gitignore`, `.env.example`, `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, ESLint/Prettier config, and `docker-compose.yml`.
4. Scaffold workspace packages (`packages/shared`, `apps/api`, `apps/web`) with pinned, compatible package versions.
5. Create or verify `AGENTS.md`, `.agents/rules/`, `.agents/skills/`, `.agents/agents/`, and `docs/`.
6. Install workspace dependencies with `pnpm install` and verify workspace linking.

## Files It May Modify
- Root config files (`package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `docker-compose.yml`, `.env.example`, `.gitignore`, `.prettierrc`, `eslint.config.*`)
- `AGENTS.md`, `.agents/**`, `docs/**`
- Package manifests (`apps/*/package.json`, `packages/*/package.json`)

## Validation Requirements
- `pnpm -r exec tsc --noEmit` (once TypeScript configs and source files exist)
- `git status` confirms no secrets or `.env` files are staged/tracked.

## Expected Outputs
- Functioning pnpm workspace with linked internal packages (`@bluehub/shared`).
- Running local environment template and documented setup steps in `README.md`.

## Completion Criteria
- Dependencies resolve cleanly without peer/version conflicts.
- Documentation and rules are aligned with actual workspace structure.

## Failure and Recovery Procedure
- **pnpm missing:** Enable via `corepack enable` or install `pnpm` globally matching `packageManager` in root `package.json`.
- **Docker unavailable:** Fall back to local PostgreSQL service on port `5432` and document exact connection string in `.env` (never commit `.env`).
- **Dependency conflict:** Pin exact compatible versions in `package.json`, remove `node_modules` and `pnpm-lock.yaml`, and re-run `pnpm install`.


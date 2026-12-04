# Deployment & Operations Runbook — BlueHub

## 1. Environment Configuration Checklist
Ensure all required variables from `.env.example` are configured in the target environment before booting:

| Variable | Required | Production Requirements |
| --- | --- | --- |
| `NODE_ENV` | Yes | Must be `production` |
| `PORT` | Yes | API listening port (default `4000`) |
| `DATABASE_URL` | Yes | PostgreSQL connection string with TLS enabled in managed environments |
| `CORS_ORIGIN` | Yes | Explicit origin allowlist (comma-separated); wildcard `*` is rejected on startup |
| `JWT_ACCESS_SECRET` | Yes | Random >= 32-char secret (placeholder `change-me*` values fail startup) |
| `JWT_REFRESH_SECRET` | Yes | Distinct random >= 32-char secret (placeholder `change-me*` values fail startup) |
| `JWT_ACCESS_EXPIRES_IN` | No | Default `15m` |
| `JWT_REFRESH_EXPIRES_DAYS` | No | Default `7` |
| `NEXT_PUBLIC_API_URL` | Yes | `/api/v1` (recommended same-origin proxy path) or public HTTPS URL of `/api/v1` |
| `INTERNAL_API_ORIGIN` | Yes (proxy mode) | Internal URL where Next.js rewrites `/api/v1/*` (e.g., `http://127.0.0.1:4000`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Public HTTPS URL of `apps/web` |
| `COOKIE_SECURE` | No | Defaults to `true` in `production`; set `"false"` only for local HTTP prod testing |
| `AI_PROVIDER` | No | Default `openai`; also supports `gemini` (Google Gemini native) or OpenAI-compatible |
| `AI_API_KEY` | No | Optional backend-only secret; if omitted, AI enters deterministic `UNAVAILABLE_FALLBACK` mode |
| `AI_MODEL` | No | Default `gpt-4o-mini` (or e.g. `gemini-3.5-flash-lite` for Gemini) |
| `AI_BASE_URL` | No | Default `https://api.openai.com/v1` (auto-defaults to Gemini endpoint when `AI_PROVIDER=gemini`) |
| `ENABLE_SWAGGER` | No | Set `false` in production unless internal docs access is desired |

## 2. Database Migration Safety
- **Always back up PostgreSQL before running migrations.**
- Apply pending migrations non-interactively using:
  ```bash
  pnpm --filter @bluehub/api db:migrate:deploy
  ```
- Verify migration state:
  ```bash
  pnpm --filter @bluehub/api exec prisma migrate status
  ```
- **Never** run `prisma migrate reset`, `prisma migrate dev`, or `prisma db push` against production databases.
- **Do not** run `pnpm db:seed` in production unless bootstrapping initial active `Sector` and `BusinessCategory` records intentionally (demo enterprises and demo users are strictly for development/demonstration environments).

## 3. Production Build & Startup
```bash
pnpm install --frozen-lockfile
pnpm --filter @bluehub/shared build
pnpm --filter @bluehub/api db:generate
NODE_ENV=production pnpm build
```

Start services:
- API: `NODE_ENV=production pnpm --filter @bluehub/api start`
- Web: `NODE_ENV=production pnpm --filter @bluehub/web start`

Verify readiness probe:
- `GET /api/v1/health` returns `200 OK` with `{ "status": "ok", "database": "connected" }`.

## 4. Security Posture Verification
- **Passwords & Sessions:** Argon2id hashing (`argon2`), short-lived JWT access token + HTTP-only `SameSite=Lax` `Secure` cookies (`bluehub_access`, `bluehub_refresh`), SHA-256 hashed refresh token rotation with reuse family revocation.
- **RBAC & Multi-Tenant Isolation:** Global `JwtAuthGuard`, `RolesGuard`, and service-level `BusinessMember` + `DataPermission` / `DataShareGrant` checks enforced on every business and discovery endpoint.
- **Transport & Headers:** `helmet` middleware, explicit CORS allowlist with credentials, global `ThrottlerGuard` plus tighter rate limits on `/auth/*`, `/ai/*`, and `/reports/*`.
- **Upload & Input Validation:** Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`) and strict 2 MB / 2,000-row CSV validation.
- **Audit Trail:** Security, sharing, connection, and moderation events persisted to `AuditLog`.

## 5. PostgreSQL Backup & Recovery
- **Logical Backup (Pre-Migration / Scheduled):**
  ```bash
  pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl -f "bluehub_$(date -u +%Y%m%dT%H%M%SZ).dump"
  ```
- **Restore to Clean Database:**
  ```bash
  pg_restore --clean --if-exists --no-owner --no-acl -d "$DATABASE_URL" bluehub_backup.dump
  ```
- Retain automated daily snapshots and verify restore integrity periodically against a staging instance.


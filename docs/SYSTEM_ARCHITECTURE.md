# System Architecture — BlueHub

## 1. Architectural Style
BlueHub is implemented as a **pnpm monorepo** containing a **modular monolith backend** (`apps/api`), a **Next.js App Router frontend** (`apps/web`), and a **shared contracts package** (`packages/shared`).

```text
+-------------------------------------------------------------------+
|                        apps/web (Next.js)                         |
|  App Router • Tailwind • shadcn/ui • TanStack Query • Recharts    |
+---------------------------------+---------------------------------+
                                  | HTTPS JSON (/api/v1) + Cookies
+---------------------------------v---------------------------------+
|                        apps/api (NestJS)                          |
|  Auth • Users • Sectors • Businesses • Records • Analytics        |
|  AI • Reports • Permissions • Investors • Discovery • Connections |
|  Opportunities • Notifications • Admin • Audit                    |
+----------------+--------------------------------+-----------------+
                 | Prisma ORM                     | AiProvider Port
+----------------v----------------+      +--------v-----------------+
|       PostgreSQL Database       |      |  External LLM (Optional) |
|  Normalized tables + JSONB      |      |  or Deterministic Fallback |
+---------------------------------+      +--------------------------+
```

## 2. Package Boundaries
- **`packages/shared`**: Zero-runtime-dependency TypeScript types, enums, Zod validation schemas, CSV schemas, and sector field schema descriptors shared between `apps/api` and `apps/web`.
- **`apps/api`**: NestJS modular monolith exposing `/api/v1/*` REST APIs and Swagger docs (`/api/docs`). Contains all business rules, deterministic financial calculators, RBAC/permission guards, Prisma database access, and AI orchestration.
- **`apps/web`**: Next.js App Router UI consuming `/api/v1/*` with `credentials: 'include'`. Renders sector forms dynamically from `Sector.profileSchema` and enforces no security boundaries on the client alone.

## 3. Key Architectural Principles
1. **Sector-Agnostic Registry:** Sectors, categories, and sector-specific form/validation schemas live in the `Sector` model (`profileSchema` JSONB) and shared schema validators rather than `if (sector === ...)` branches scattered across the app.
2. **Deterministic Financial Truth:** All financial totals, surpluses, trends, and completeness metrics are computed deterministically in TypeScript (`AnalyticsService`). AI services receive pre-computed metrics and strictly explain/summarize them.
3. **Backend-Enforced Consent & Privacy:** Every business read or investor view evaluates user role, `BusinessMember` ownership, `DataPermission.visibility`, and active `DataShareGrant` records on the server.
4. **Provider-Independent AI:** `AiService` depends on an `AiProvider` interface injected via NestJS DI. If no provider key is present, it returns a deterministic unavailable/fallback response cleanly.

## 4. Implementation Status
- **Phase 0–1 (Current):** Monorepo workspace structure, documentation, Prisma database schema, migrations, and synthetic seed data.
- **Phases 2–10 (Planned):** Backend API modules, analytics/CSV pipeline, Next.js UI, AI integration, full QA, and deployment readiness.


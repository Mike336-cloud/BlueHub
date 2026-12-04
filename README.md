# BlueHub

**Connecting Blue Economy Businesses to Intelligence, Markets, and Investment.**

BlueHub is an AI-powered Blue Economy business, market, and investment intelligence platform initially focused on Kenya's coastal region, built as a sector-agnostic TypeScript `pnpm` monorepo. It enables coastal enterprises to track financial and operational records, compute deterministic analytics, control granular investor data sharing, generate investment-readiness reports, and access actionable role-specific AI intelligence — while connecting opted-in enterprises with impact and growth investors.

> **Synthetic Data & Informational AI Notice:** All pre-seeded demonstration businesses, financial records, opportunities, and investor profiles in `apps/api/prisma/seed.ts` are explicitly labelled synthetic demo data (`isDemoData: true`). All AI outputs are informational insights grounded strictly in backend calculations and authorized records — never verified financial audits, credit ratings, loan approvals, or investment guarantees.

---

## Key Features by Role

### 1. Business Owner (`BUSINESS_OWNER`)
- **Enterprise Onboarding & Dynamic Sector Profiles:** Database-driven sector schemas (`Sector` registry in PostgreSQL) supporting **Fisheries, Aquaculture & Mariculture** and **Coastal & Marine Tourism**, extensible to **Maritime Transport**, **Ports & Logistics**, and **Marine Services** without rewriting core services.
- **Records Ledger & CSV Import:** Full CRUD for `SALE`, `EXPENSE`, `OPERATIONAL`, and `INVENTORY` entries plus downloadable CSV templates and row-by-row validated batch imports.
- **Deterministic Business Analytics:** Backend-computed total revenue, expenses, operating surplus, margin percentages, monthly trends, category breakdowns, mixed-currency protection, and completeness scoring (`AnalyticsService`).
- **AI Business Intelligence (`/dashboard/business/intelligence`):**
  - **Performance Analysis:** Month-over-month revenue, expense, and operating margin deltas, cost driver shares, unusual activity alerts, and structured finding/action cards.
  - **Recommended Actions:** Prioritized (`HIGH` / `MEDIUM` / `LOW`) recommendations tied to supporting data and assumptions.
  - **Forecasts & What-If Scenarios:** Linear trend projection (automatically withheld with clear guidance when fewer than 3 sales months exist) and an interactive What-If sensitivity explorer (`POST /api/v1/businesses/:id/ai/scenarios`).
  - **Investment Readiness Diagnostic:** Categorized profile/financial/operational gaps and investor document preparation checklist.
  - **Ask BlueHub AI:** Single-tenant conversational Q&A grounded strictly in authorized enterprise metrics (`POST /api/v1/businesses/:id/ai/ask`).
- **Investment-Readiness Reports & PDF Export (`/dashboard/business/reports`):** 11-section structured readiness report persisted in `AIReport` with binary PDF download via PDFKit.
- **Consent-Driven Privacy Controls (`/dashboard/business/sharing` & `connections`):** Switch between `PRIVATE` and `DISCOVERABLE`, toggle public summary categories, approve/decline investor connection requests, and grant or revoke granular `DataShareGrant` scopes (`FINANCIAL_SUMMARY`, `OPERATIONAL_METRICS`, `FUNDING_NEEDS`, `CONTACT_DETAILS`, `READINESS_REPORT`).

### 2. Investor (`INVESTOR`)
- **Mandate & Preferences (`/dashboard/investor/preferences`):** Configure preferred sectors, coastal counties, business stages, ticket range (`KES`), and partnership structures.
- **Consent-Aware Discovery (`/dashboard/investor/discover`):** Filter `DISCOVERABLE` coastal enterprises by sector, county, stage, funding status, or keyword; `PRIVATE` enterprises remain hidden (`403 Forbidden`).
- **Investor AI Intelligence (`/dashboard/investor/intelligence`):**
  - **Opportunity Matching:** Mandate alignment across opted-in enterprises without fabricated credit scores.
  - **Business Comparison:** Side-by-side comparison of 2–4 permitted enterprises using consent-filtered metrics and missing-data indicators.
  - **Due Diligence Assistant:** Grounded Q&A separating verified platform calculations from owner-declared claims and identifying missing evidence.
  - **Connection Recommendations:** Partnership candidate discovery with direct connection actions.
- **Saved List, Connections & Notifications:** Bookmark enterprises, send/withdraw connection requests, view granted readiness summaries, and manage read notifications.

### 3. Blue Economy Market Intelligence (`BUSINESS_OWNER`, `INVESTOR`, `ADMIN`)
- Integrated into **Opportunities** (`/dashboard/opportunities`):
  - **Aggregated Sector Trends & Cross-Sector Linkages:** Privacy-safe sector participation stats and structured synergy hypotheses (`EVIDENCE_LINKED` vs `ECOSYSTEM_HYPOTHESIS`) without exposing private enterprise ledgers.
  - **Live External Blue Economy Feeds:**
    - **Open-Meteo Marine API:** Real-time wave height, wave period, and sea surface temperature across broad Kenyan coastal hubs (`Mombasa`, `Kilifi`, `Diani / Kwale`, `Lamu` — city/port reference coordinates only; no sensitive fishing locations).
    - **World Bank Open Data API v2:** Source- and year-stamped Kenya benchmarks (`ER.FSH.AQUA.MT` aquaculture production and `ST.INT.ARVL` international tourism arrivals).
  - **Future Institutional Integration Notes:** Clearly documents institutional data sources without open REST APIs (`KMFRI`, `KNBS`, `Kenya Maritime Authority`).

### 4. Platform Administrator (`ADMIN`)
- **Governance & Moderation (`/dashboard/admin/*`):** Manage user statuses, enterprise verification queues (`PENDING_REVIEW`, `VERIFIED`, `FLAGGED`), dynamic sectors/categories, opportunity listings, and `AuditLog` trails.
- **Blue Economy & Platform Admin AI (`/dashboard/admin/intelligence`):** Aggregated onboarding funnels, profile completeness diagnostics, recurring missing field distributions, and coastal county coverage gaps without exposing private business ledgers.

---

## Tech Stack & Monorepo Layout

- `apps/web` — Next.js 15 App Router, React, TypeScript (strict), Tailwind CSS, TanStack Query, React Hook Form, Zod, Recharts
- `apps/api` — NestJS 11 modular monolith (`/api/v1`), Prisma ORM, PostgreSQL 16, Swagger (`/api/docs`), Argon2id + HTTP-only cookies, PDFKit, `helmet`, `@nestjs/throttler`
- `packages/shared` — Shared TypeScript types, enums, Zod validation schemas, and sector schema validators
- `docs/` — Architecture, DB schema, security model, API spec, completion audit, demo runbook, deployment runbook, and AI intelligence audit/test reports
- `.agents/` — Project engineering rules, workflow skills, and domain conventions

---

## Prerequisites

- **Node.js** `>= 22.0.0`
- **pnpm** `>= 9.0.0` (`corepack enable pnpm`)
- **Docker & Docker Compose** (or PostgreSQL 16+)

---

## Local Development Quick Start

1. **Install workspace dependencies:**
   ```bash
   pnpm install
   ```

2. **Create environment configuration:**
   ```bash
   cp .env.example .env
   ```
   *(Never commit `.env` to Git. Keep `NEXT_PUBLIC_API_URL="/api/v1"` so frontend calls proxy cleanly through Next.js to `INTERNAL_API_ORIGIN="http://127.0.0.1:4000"`. If you also use `apps/api/.env`, avoid duplicating `AI_*` variables there so root `.env` remains your single source of truth for AI credentials.)*

3. **Configure AI Provider (Optional — Safe Deterministic Fallback Without a Key):**
   Edit root `.env` with backend-only credentials (never use `NEXT_PUBLIC_*` for API keys):
   - **Option A — Google Gemini Native (Recommended):**
     ```env
     AI_PROVIDER="gemini"
     AI_MODEL="gemini-3.5-flash-lite"
     AI_BASE_URL="https://generativelanguage.googleapis.com/v1beta"
     AI_API_KEY="your-gemini-api-key"
     ```
   - **Option B — OpenAI / OpenAI-Compatible:**
     ```env
     AI_PROVIDER="openai"
     AI_MODEL="gpt-4o-mini"
     AI_BASE_URL="https://api.openai.com/v1"
     AI_API_KEY="your-openai-api-key"
     ```
   - **Option C — Offline / No Key:** Leave `AI_API_KEY=""`. The platform remains fully functional and transparently returns `UNAVAILABLE_FALLBACK` deterministic insights.

4. **Start PostgreSQL, generate Prisma Client, run migrations, and seed demo data:**
   ```bash
   docker compose up -d postgres --wait
   pnpm --filter @bluehub/shared build
   pnpm db:generate
   pnpm db:migrate
   pnpm db:seed
   ```

5. **Start both API and Web apps:**
   ```bash
   pnpm dev
   ```
   Or start in separate terminals:
   ```bash
   pnpm --filter @bluehub/api dev
   pnpm --filter @bluehub/web dev
   ```

- **Web App:** `http://localhost:3000`
- **API Base:** `http://localhost:4000/api/v1`
- **Health Check:** `http://localhost:4000/api/v1/health`
- **Swagger / OpenAPI Docs:** `http://localhost:4000/api/docs`

### Local Synthetic Demo Accounts
All seeded local demo accounts can be signed into quickly via the one-click **Demo Sign-In** buttons on `/login` (the local development demo password constant lives solely inside [`apps/api/prisma/seed.ts`](./apps/api/prisma/seed.ts) — update/disable seed accounts before any public deployment):

- `pwani.owner@bluehub.local` — Pwani Cold-Chain & Seafood Processors Ltd (Fisheries, `DISCOVERABLE`, granted `READINESS_REPORT`)
- `kilifi.owner@bluehub.local` — Kilifi Seaweed & Shellfish Mariculture Enterprise (Mariculture, `DISCOVERABLE`)
- `diani.owner@bluehub.local` — Diani Reef & Marine Eco-Excursions (Coastal Tourism, `DISCOVERABLE`, pending investor request)
- `lamu.owner@bluehub.local` — Lamu Heritage Dhow & Eco-Lodge (`PRIVATE` isolation demo)
- `investor.demo@bluehub.local` — Blue Coast Impact Ventures (`INVESTOR`)
- `admin.demo@bluehub.local` — Platform Administrator (`ADMIN`)

---

## Verification & Build Commands

```bash
# TypeScript strict typecheck across @bluehub/shared, @bluehub/api, and @bluehub/web
pnpm typecheck

# ESLint check across all workspaces
pnpm lint

# Production build (stop active `next dev` first so `.next/` does not collide)
NODE_ENV=production pnpm build

# Backend unit tests
pnpm --filter @bluehub/api test

# Backend E2E integration tests (requires running PostgreSQL)
pnpm --filter @bluehub/api test:e2e --runInBand
```

---

## Security & Architecture Guardrails

1. **Deterministic Financial Truth:** Financial totals, margins, category shares, completeness scores, linear trend forecasts, and what-if simulations are computed deterministically in TypeScript before any LLM call.
2. **Backend-Enforced RBAC & Consent Isolation:** Argon2id passwords, HTTP-only `SameSite=Lax` cookies, global `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `BusinessMember` ownership checks, and `DataPermission` / `DataShareGrant` enforcement in API services.
3. **No Sensitive Location Leakage:** Marine external feeds query general coastal county hubs only; precise productive fishing coordinates are never collected or exposed.

---

## Project Documentation Index

- [`docs/COMPLETION_AUDIT.md`](./docs/COMPLETION_AUDIT.md) — Full-stack audit & verification matrix
- [`docs/DEMO_RUNBOOK.md`](./docs/DEMO_RUNBOOK.md) — Presenter walkthrough & stage recovery guide
- [`docs/DEPLOYMENT_RUNBOOK.md`](./docs/DEPLOYMENT_RUNBOOK.md) — Production build, migrations, cookies, and PostgreSQL backup checklist
- [`docs/AI_INTELLIGENCE_AUDIT.md`](./docs/AI_INTELLIGENCE_AUDIT.md) — AI Intelligence upgrade audit & design
- [`docs/AI_INTELLIGENCE_IMPLEMENTATION.md`](./docs/AI_INTELLIGENCE_IMPLEMENTATION.md) — Role capabilities & data-source mapping
- [`docs/AI_INTELLIGENCE_TEST_REPORT.md`](./docs/AI_INTELLIGENCE_TEST_REPORT.md) — Automated, isolation, and live external/AI test results
- [`docs/SYSTEM_ARCHITECTURE.md`](./docs/SYSTEM_ARCHITECTURE.md) & [`docs/DATABASE_DESIGN.md`](./docs/DATABASE_DESIGN.md) & [`docs/API_SPECIFICATION.md`](./docs/API_SPECIFICATION.md)

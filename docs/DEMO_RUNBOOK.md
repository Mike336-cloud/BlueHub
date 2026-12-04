# BlueHub — Live Demonstration & Presenter Runbook

This runbook guides presenters step-by-step through starting, seeding, configuring AI, demonstrating the full Business Owner + Investor + Admin workflows, and recovering cleanly during a hackathon or innovation panel presentation.

> **Important Note on Synthetic Data:** Every pre-seeded enterprise, financial ledger row, opportunity, investor, and report in `apps/api/prisma/seed.ts` is fictional coastal demonstration data explicitly tagged `isDemoData: true` (`Synthetic Demo Enterprise`).

---

## 1. Prerequisites & Required Environment Variables

Ensure Node.js (`>= 22`), `pnpm` (`>= 9`), and Docker / PostgreSQL are available.

Copy `.env.example` to `.env` (and keep `apps/api/.env` aligned if used separately) before starting:

- **Database:** `DATABASE_URL` pointing to local PostgreSQL (`postgresql://bluehub:<password>@localhost:5433/bluehub`).
- **Auth & CORS:**
  - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (at least 32 random non-placeholder chars in production).
  - `CORS_ORIGIN="http://localhost:3000,http://127.0.0.1:3000"`
- **Frontend API Routing (Same-Origin Proxy):**
  - `NEXT_PUBLIC_API_URL="/api/v1"`
  - `INTERNAL_API_ORIGIN="http://127.0.0.1:4000"`
  - `NEXT_PUBLIC_APP_URL="http://localhost:3000"`
- **AI Integration (Backend-Only — NEVER use `NEXT_PUBLIC_` for keys):**
  - Option A (OpenAI / OpenAI-compatible): `AI_PROVIDER="openai"`, `AI_MODEL="gpt-4o-mini"`, `AI_BASE_URL="https://api.openai.com/v1"`, `AI_API_KEY="<your-key>"`
  - Option B (Google Gemini Native): `AI_PROVIDER="gemini"`, `AI_MODEL="gemini-3.5-flash-lite"`, `AI_API_KEY="<your-gemini-key>"`
  - Option C (Offline / No Key): Leave `AI_API_KEY=""` — the platform runs cleanly in honest `[Deterministic Fallback]` (`UNAVAILABLE_FALLBACK`) mode.

---

## 2. Starting the Database, Backend API, and Frontend

1. **Start PostgreSQL:**
   ```bash
   docker compose up -d
   ```
2. **Apply Migrations & Seed Demonstration Dataset:**
   ```bash
   pnpm --filter @bluehub/shared build
   pnpm --filter @bluehub/api db:generate
   pnpm db:migrate
   pnpm db:seed
   ```
3. **Start Backend & Frontend (Development Mode):**
   ```bash
   pnpm dev
   ```
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:4000/api/v1` (Health check: `http://localhost:4000/api/v1/health`)
   - OpenAPI / Swagger Docs: `http://localhost:4000/api/docs`

   *For production mode preview locally:* build cleanly with `NODE_ENV=production pnpm build` (after stopping `pnpm dev` so `.next` does not collide), set `COOKIE_SECURE="false"` only if accessing over plain HTTP non-localhost IP, then run `pnpm --filter @bluehub/api start:prod` and `pnpm --filter @bluehub/web start`.

---

## 3. Demonstration Accounts & Access Notes

Running `pnpm db:seed` creates deterministic local development demo accounts (credentials are maintained solely in `apps/api/prisma/seed.ts` for local/demo use; change or disable before public hosting). On `/login`, presenters can click quick **Demo Sign-In** buttons or sign in manually:

| Role | Demo Email | Purpose in Demo |
|---|---|---|
| **Business Owner (Fisheries)** | `pwani.owner@bluehub.local` | Pwani Cold-Chain & Seafood Processors Ltd (Mombasa) — 6 months of sales/expenses, operational & inventory logs, `DISCOVERABLE`, granted `READINESS_REPORT` |
| **Business Owner (Coastal Tourism)** | `diani.owner@bluehub.local` | Diani Reef & Marine Eco-Excursions (Kwale) — `DISCOVERABLE`, pending investor request |
| **Business Owner (Mariculture)** | `kilifi.owner@bluehub.local` | Kilifi Seaweed & Shellfish Mariculture Enterprise (Kilifi) — `DISCOVERABLE` |
| **Business Owner (Private)** | `lamu.owner@bluehub.local` | Lamu Heritage Dhow & Eco-Lodge — strictly `PRIVATE` (demonstrates privacy isolation) |
| **Investor** | `investor.demo@bluehub.local` | Blue Coast Impact Ventures (Mombasa) — saved businesses, accepted + pending connections |
| **Platform Admin** | `admin.demo@bluehub.local` | Full platform moderation (`/dashboard/admin/*`), sectors, verification, audit logs |

*Note:* The `/register` flow also lets you create a brand-new live `BUSINESS_OWNER` or `INVESTOR` account during the presentation and complete `/onboarding`.

---

## 4. Recommended Live Demo Script (7–10 Minutes)

### Part A — Landing & Sector Registry (1 minute)
1. Open `http://localhost:3000` and review the coastal enterprise overview, **Sectors** (`/sectors`), and **How It Works** (`/how-it-works`).
2. Highlight that BlueHub is **sector-agnostic**: core platform logic reads dynamic fields from the PostgreSQL `Sector` registry (`fisheries-aquaculture-mariculture` and `coastal-marine-tourism`).

### Part B — Fisheries Business Owner Workflow (3 minutes)
1. Click **Sign In** (`/login`) and select **Pwani Cold-Chain (Fisheries)** (`pwani.owner@bluehub.local`).
2. **Overview (`/dashboard`):** Point out the `Synthetic Demo Enterprise` badge, deterministic KPI cards (Revenue `KES 10,370,000`, Expenses `KES 6,660,000`, Operating Surplus `KES 3,710,000`, margin, profile completeness), and quick actions.
3. **Business Profile (`/dashboard/business/profile`):** Show dynamic Fisheries sector fields (cold storage capacity kg, monthly processing capacity, HACCP/cold-chain flags) feeding deterministic completeness scoring.
4. **Records & CSV Import (`/dashboard/business/records` & `/dashboard/business/imports`):**
   - Download the CSV template (`GET /api/v1/businesses/:id/imports/template`) or upload a valid CSV and show row-level validation reporting.
5. **Analytics (`/dashboard/business/analytics`):** Show Recharts monthly revenue/expense/surplus trends, category breakdowns, and data-quality notices (zero fabricated numbers).
6. **AI Intelligence (`/dashboard/business/intelligence`):**
   - Click **Generate AI Insights** and inspect the structured narrative, deterministic metric snapshot, explicit `Informational AI Disclaimer`, and saved history sidebar.
   - *Expected behavior:* If `AI_API_KEY` is configured, status badge shows `GENERATED`; if unconfigured/unreachable, status badge shows `UNAVAILABLE_FALLBACK` with deterministic fallback commentary.
7. **Investment-Readiness Report (`/dashboard/business/reports`):**
   - Open an existing or newly generated 11-section readiness report and demonstrate **Download PDF** (streams real binary PDF from `GET .../export`).

### Part C — Coastal Tourism Enterprise & Connection Approval (2 minutes)
1. Log out and sign in as **Diani Reef Eco-Excursions (Tourism)** (`diani.owner@bluehub.local`).
2. Open **Business Profile** to show completely different dynamic Tourism attributes (vessels/rooms count, daily guest capacity, marine safety certification) without hardcoded page branches.
3. Open **Sharing & Privacy (`/dashboard/business/sharing`):** Show visibility toggles (`PRIVATE` vs `DISCOVERABLE`) and granular data category switches.
4. Open **Connections (`/dashboard/business/connections`):** Inspect the pending request from **Blue Coast Impact Ventures (Demo)**, review the granular grant scope checkboxes (`FINANCIAL_SUMMARY`, `OPERATIONAL_METRICS`, `FUNDING_NEEDS`, `CONTACT_DETAILS`, `READINESS_REPORT`), and optionally click **Accept & Grant Access**.

### Part D — Consent-Driven Investor Discovery & Privacy Isolation (2–3 minutes)
1. Log out and sign in as **Demo Investor** (`investor.demo@bluehub.local`).
2. **Overview (`/dashboard`):** Point out Saved Enterprises, Pending/Accepted connections, and Notifications (with **Mark all read** / **Mark read**).
3. **Discover (`/dashboard/investor/discover`):**
   - Filter by Sector, County, Stage, or Seeking Funding.
   - Note that **Lamu Heritage Eco-Lodge** (`PRIVATE`) does **not** appear anywhere in Investor Discovery.
4. **Enterprise Detail (`/dashboard/investor/businesses/[id]`):**
   - Open **Pwani Cold-Chain & Seafood Processors Ltd**: verify that permitted scopes (`FINANCIAL_SUMMARY`, `OPERATIONAL_METRICS` including formatted Sector Operational Details, `FUNDING_NEEDS`, and `READINESS_REPORT` summary) are visible while unshared direct `CONTACT_DETAILS` remain hidden behind the consent wall.

### Part E — Admin Portal Overview (1 minute, optional)
1. Log in as **Admin** (`admin.demo@bluehub.local`) on the same web portal (`/login`) — Admin routes appear automatically under `/dashboard/admin/*` (`Users`, `Businesses`, `Sectors`, `Opportunities`, `Audit Logs`).

---

## 5. Recovery & Fallback Procedures

| Scenario | Recovery Action |
|---|---|
| **API or Web stops responding** | Check `GET http://localhost:4000/api/v1/health`. If down, restart via `pnpm dev` cleanly (or `pnpm --filter @bluehub/api dev` and `pnpm --filter @bluehub/web dev`). |
| **Database looks cluttered mid-rehearsal** | Reset and re-seed clean demo state: `pnpm --filter @bluehub/api exec prisma migrate reset --force && pnpm db:seed`. |
| **Rate limit hit (`429`) during rapid clicks** | Auth endpoints allow 20 req/min and AI/Reports allow 15 req/min; wait 60s before re-submitting. |
| **Internet drops or `AI_API_KEY` quota exceeded** | Keep presenting! BlueHub automatically catches timeouts/HTTP errors and renders honest `[Deterministic Fallback]` (`UNAVAILABLE_FALLBACK`) summaries computed from live PostgreSQL metrics with zero UI crash. |
| **Login cookie issues on non-localhost HTTP** | Ensure browser uses `http://localhost:3000` (not `127.0.0.1` mixed with `localhost`), `NEXT_PUBLIC_API_URL="/api/v1"`, and clear stale site cookies if switching ports. |


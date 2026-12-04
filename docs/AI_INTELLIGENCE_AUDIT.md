# BlueHub — AI Intelligence Audit & Upgrade Design

**Date:** 2026-12-04  
**Status:** Phase 1 Audit Complete — Upgrade Design Ready for Execution  

---

## 1. Current AI Insights Audit

### What Currently Exists
- **Shared Contracts ([`packages/shared/src/ai.ts`](file:///home/mike/BlueHub/packages/shared/src/ai.ts)):**
  - `aiPerformanceInsightSchema`: 6 flat fields (`executiveSummary`, `recordedFactHighlights`, `aiObservations`, `unusualPatterns`, `missingDataAndUncertainty`, `operationalFocusAreas`).
  - `aiReadinessNarrativeSchema`: 5 narrative fields embedded inside an 11-section `InvestmentReadinessReportContent`.
  - `AI_INFORMATIONAL_DISCLAIMER`: mandatory trust & non-advice disclaimer.
- **Backend AI Module (`apps/api/src/ai/`):**
  - [`ai-provider.interface.ts`](file:///home/mike/BlueHub/apps/api/src/ai/ai-provider.interface.ts): `AiProvider` abstraction (`getProviderInfo`, `isConfigured`, `generateStructuredJson<T>`).
  - [`openai-compatible.provider.ts`](file:///home/mike/BlueHub/apps/api/src/ai/openai-compatible.provider.ts): Calls OpenAI-compatible `/chat/completions` OR Google Gemini native `generateContent` using environment-configured `AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL`, and `AI_API_KEY`.
  - [`context-builder.service.ts`](file:///home/mike/BlueHub/apps/api/src/ai/context-builder.service.ts): Enforces single-business membership via `BusinessesService.assertMemberAccess`, invokes `AnalyticsService.computeForBusinessId` and `BusinessesService.getCompleteness`, and assembles `SingleBusinessAiContext`.
  - [`deterministic-fallback.ts`](file:///home/mike/BlueHub/apps/api/src/ai/deterministic-fallback.ts): Produces deterministic non-LLM fallback summaries when keys are missing or providers fail.
  - [`ai.controller.ts`](file:///home/mike/BlueHub/apps/api/src/ai/ai.controller.ts) & [`ai.service.ts`](file:///home/mike/BlueHub/apps/api/src/ai/ai.service.ts): Exposes `POST /businesses/:businessId/ai/insights` and `GET /businesses/:businessId/ai/insights` exclusively to `BUSINESS_OWNER` and `ADMIN`.
- **Database Storage ([`apps/api/prisma/schema.prisma`](file:///home/mike/BlueHub/apps/api/prisma/schema.prisma)):**
  - `AIReport` model stores `PERFORMANCE_SUMMARY` and `INVESTMENT_READINESS` payloads (`metricsSnapshot` + `narrativeContent` JSONB) tied to `businessId` and `AuditLog`.
- **Frontend UI ([`apps/web/src/app/dashboard/business/intelligence/page.tsx`](file:///home/mike/BlueHub/apps/web/src/app/dashboard/business/intelligence/page.tsx)):**
  - Renders date filter + Generate button, Insight History list, disclaimer banner, fallback status banner, KPI snapshot, and 4 text bullet cards.

### Why It Currently Produces Mostly Business Summaries
1. **Schema & Prompt Constraint:** `aiPerformanceInsightSchema` only asks for high-level executive summary and generic bullet arrays (`recordedFactHighlights`, `aiObservations`, `unusualPatterns`, `missingDataAndUncertainty`, `operationalFocusAreas`) without structured `finding → evidence → businessImpact → recommendedAction → confidence → limitations` intelligence objects.
2. **No Analytics Depth Passed for Scenarios/Costs:** `AnalyticsService` already computes `monthlyTrends`, `revenueByCategory`, `expensesByCategory`, and `operationalIndicators`, yet no backend service computes month-over-month deltas, top cost driver percentages, trend regression forecasts, or what-if margin scenarios before calling the AI.
3. **Zero Interactive Workflows:** Business owners cannot ask follow-up questions (`Ask BlueHub AI`), run what-if sensitivity scenarios, or drill into prioritized action items or investor-readiness remediation steps directly inside AI Insights.
4. **Business-Owner Only Silo:** `AiController` restricts `/ai/*` strictly to `/businesses/:businessId/ai/*`. Investors (`INVESTOR`), cross-sector Market Intelligence, and Administrators (`ADMIN`) currently have no AI intelligence endpoints or UI workspaces.

---

## 2. Available Data Sources & Reusable Services

| Data Source | Model / Service | Usable Signals (Subject to RBAC & Permissions) |
|---|---|---|
| **Enterprise Profiles & Dynamic Sector Schema** | `Business`, `BusinessProfileData`, `Sector`, `BusinessCategory` via `BusinessesService`, `completeness.ts` | Stage, county/town, year established, products/services, capacity, employees, dynamic sector attributes (`hasColdChain`, `coldStorageCapacityKg`, `guestCapacityPerDay`, `safetyCertified`, etc.), exact missing field lists. |
| **Financial & Operational Ledger** | `FinancialRecord` (`SALE`, `EXPENSE`, `OPERATIONAL`, `INVENTORY`) via `AnalyticsService` | Monthly revenue/expenses/surplus time series, category revenue & expense breakdowns, record counts, mixed-currency detection, operational/inventory latest indicators. |
| **Funding & Partnership Profile** | `InvestmentProfile` | Seeking funding flag, KES ask min/max, funding purpose, growth objectives, partnership interests. |
| **Sharing & Consent Controls** | `DataPermission`, `DataShareGrant` via `DiscoveryService` | `PRIVATE` vs `DISCOVERABLE` gate; explicit investor-level grant scopes (`FINANCIAL_SUMMARY`, `OPERATIONAL_METRICS`, `FUNDING_NEEDS`, `CONTACT_DETAILS`, `READINESS_REPORT`). |
| **Investor Mandate & Activity** | `InvestorProfile`, `InvestmentPreference`, `InvestorSectorPreference`, `SavedBusiness`, `ConnectionRequest` via `InvestorsService` | Preferred sectors, counties, stages, ticket min/max KES, partnership types, thesis, saved lists, active/pending/declined connections. |
| **Ecosystem Opportunities** | `Opportunity` via `OpportunitiesService` | Sector, type (`PARTNERSHIP`, `PROCUREMENT`, `TOURISM_COLLABORATION`, `MARKET_ACCESS`, `SECTOR_PROGRAMME`, `FUNDING_PROGRAMME`), county, eligibility, `isDemoData`. |
| **Platform & Audit Metrics** | `User`, `Business`, `Sector`, `ConnectionRequest`, `AIReport`, `AuditLog` via `AdminService` | Role counts, onboarding completion rate, verification status distribution, discovery opt-in rate, active grants, engagement trends. |

---

## 3. Target Upgrade Architecture

### Pipeline Principle
`Authorized Data → Backend Calculations → Validated Context → AI Analysis → Structured Insight → User Action`

- **Single AI Provider Gateway:** Reuse `OpenAiCompatibleProvider` (`AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL`, `AI_API_KEY` from env) with Zod validation, 30s timeout, and structured JSON deterministic fallbacks.
- **Logical Service Separation inside `AiModule`:**
  1. **Business Owner AI (`AiService` + `BusinessIntelligenceCalculator`):**
     - `POST/GET /api/v1/businesses/:businessId/ai/insights` — Generates & stores upgraded comprehensive intelligence (Performance Analysis + Structured `StructuredInsight` Cards + Prioritized Recommended Actions + Deterministic Trend Forecast + Investment Readiness Gap Analysis), persisting cleanly in `AIReport` alongside backward-compatible fields.
     - `POST /api/v1/businesses/:businessId/ai/scenarios` — Deterministic + AI-interpreted What-If scenario explorer (adjust revenue %, top expense %, or monthly volume growth with explicit assumptions and insufficient-data guards).
     - `POST /api/v1/businesses/:businessId/ai/ask` — Single-business conversational **Ask BlueHub AI** grounded strictly in the authorized enterprise's deterministic metrics, categories, completeness gaps, and records.
  2. **Investor Intelligence (`InvestorAiService` + `/api/v1/investor/intelligence/*`, `@Roles(INVESTOR)`):**
     - `POST /match` — Matches only `DISCOVERABLE` (or granted) businesses against the investor's `InvestmentPreference` and `InvestorSectorPreference` (or ad-hoc filter overrides), returning deterministic match criteria alignment + AI-grounded explanation (`StructuredInsight`).
     - `POST /compare` — Compares 2–4 permitted businesses side-by-side strictly respecting `DataPermission` & `DataShareGrant` scopes, highlighting differences and missing/unverified fields without fabricated scores or rankings.
     - `POST /due-diligence` — Conversational Due Diligence Assistant for one permitted business, distinguishing **Platform-Calculated Metrics** vs **Owner-Declared Profile Claims** vs **Unshared / Missing Evidence** and generating verification questions.
     - `POST /connections` — Recommends partnership/connection candidates based on alignment between declared `partnershipInterests` / `productsServices` and investor preferences, linking directly to connection actions.
  3. **Blue Economy Market & Admin Intelligence (`EcosystemAiService`):**
     - `GET/POST /api/v1/intelligence/market` (`@Roles(BUSINESS_OWNER, INVESTOR, ADMIN)`) — Aggregated, privacy-safe Blue Economy sector trends across active sectors, cross-sector synergy hypotheses (explicitly flagged as ecosystem hypotheses unless evidenced by opportunity listings), common ecosystem challenges/gaps, and an explicit `externalMarketDataStatus` integration boundary reporting zero fabricated external statistics.
     - `GET/POST /api/v1/admin/intelligence` (`@Roles(ADMIN)`) — Platform health, onboarding completion diagnostics, completeness distribution, sector coverage gaps, and engagement funnels strictly using aggregated counts and metadata (never leaking private financial ledgers).

- **Storage Strategy:** Reuse `AIReport` for persisted business-owner intelligence runs (backwards-compatible `narrativeContent` structure) and `AuditLog` for auditable Q&A, matching, comparison, market, and admin intelligence actions without adding unnecessary database tables.

---

## 4. Phased Delivery Checklist
- **Phase 1:** Audit & design documented (`docs/AI_INTELLIGENCE_AUDIT.md`) — *Complete*
- **Phase 2:** Shared Zod contracts (`@bluehub/shared`) + Business Owner deterministic intelligence calculator, recommendations, forecasts/what-if scenarios, readiness remediation, and Ask BlueHub AI
- **Phase 3:** Investor Intelligence service & controller (Matching, Comparison, Due Diligence Q&A, Connection Recommendations)
- **Phase 4 & 5:** Blue Economy Market Intelligence & Admin Platform Intelligence services + controllers
- **Phase 6:** Upgraded UI workspaces across Business Owner (`/dashboard/business/intelligence`), Investor (`/dashboard/investor/intelligence`), Market Opportunities (`/dashboard/opportunities`), and Admin (`/dashboard/admin/intelligence`)
- **Phase 7:** Unit tests, E2E RBAC/isolation/fallback/malformed-AI tests, full lint/typecheck/build, live Gemini test, and deliverable documentation


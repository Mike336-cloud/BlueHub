# BlueHub — AI Intelligence Upgrade Implementation Summary

**Date:** 2026-12-04  
**Scope:** Multi-role actionable AI Intelligence across Business Owner, Investor, Blue Economy Market Ecosystem, and Platform Governance Admin roles.

---

## 1. Architecture & Pipeline

Every AI endpoint follows the deterministic pipeline:

`Authorized Data → Backend Calculations → Validated Context → AI Analysis → Structured Insight → User Action`

- **Single Provider Gateway ([`OpenAiCompatibleProvider`](file:///home/mike/BlueHub/apps/api/src/ai/openai-compatible.provider.ts)):** Reads `AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL`, and `AI_API_KEY` from environment variables (never hardcoded or sent to the browser). Supports OpenAI-compatible `/chat/completions` as well as Google Gemini native `generateContent` (`AI_PROVIDER="gemini"`), strips optional code fences, filters Gemini internal `thought` parts, includes one automatic `1200ms` retry on transient HTTP `503`, enforces `30s` timeouts, and validates every response against Zod schemas in [`packages/shared/src/ai.ts`](file:///home/mike/BlueHub/packages/shared/src/ai.ts).
- **Shared Execution Wrapper ([`AiService.runStructuredWithFallback`](file:///home/mike/BlueHub/apps/api/src/ai/ai.service.ts)):** Ensures missing keys, HTTP errors, timeouts, or schema mismatches fall back gracefully to deterministic structured responses with explicit `status: 'UNAVAILABLE_FALLBACK'` and `unavailableReason`.
- **Shared Prompt Contracts ([`prompt-specs.ts`](file:///home/mike/BlueHub/apps/api/src/ai/prompt-specs.ts)):** Keeps all system prompts synchronized with Zod contracts for `StructuredInsight` (`title`, `insightType`, `summary`, `finding`, `evidence`, `businessImpact`, `recommendedAction`, `confidence`, `limitations`).
- **Persistence:** Existing `AIReport` table stores generated business performance intelligence & readiness reports; `AuditLog` captures Q&A, matching, comparison, due diligence, market intelligence, and admin intelligence events without adding unnecessary database tables.

---

## 2. Implemented Capabilities & Data Sources by Role

### Business Owner (`BUSINESS_OWNER`, `ADMIN`)
- **Backend Services:** [`business-intelligence.calculator.ts`](file:///home/mike/BlueHub/apps/api/src/ai/business-intelligence.calculator.ts), [`context-builder.service.ts`](file:///home/mike/BlueHub/apps/api/src/ai/context-builder.service.ts), [`ai.service.ts`](file:///home/mike/BlueHub/apps/api/src/ai/ai.service.ts), [`ai.controller.ts`](file:///home/mike/BlueHub/apps/api/src/ai/ai.controller.ts)
- **Data Sources:** `Business`, `BusinessProfileData`, `InvestmentProfile`, `Sector` schema, and `FinancialRecord` (`SALE`, `EXPENSE`, `OPERATIONAL`, `INVENTORY`) strictly scoped to one authorized business via `BusinessesService.assertMemberAccess`.
- **Capabilities & Endpoints:**
  1. `POST /api/v1/businesses/:businessId/ai/insights`: Performance analysis (month-over-month revenue, expense, and operating margin deltas), top expense/revenue driver breakdown, unusual activity alerts, prioritized recommendations (`HIGH` / `MEDIUM` / `LOW`), linear trend forecast (`>= 3` monthly sales periods required; explicitly withheld when insufficient or mixed-currency), and investment-readiness checklist.
  2. `POST /api/v1/businesses/:businessId/ai/scenarios`: What-If sensitivity simulator (`revenueChangePercent`, `expenseChangePercent`, `horizonMonths` 1–6) computed deterministically in TypeScript + AI trade-off commentary.
  3. `POST /api/v1/businesses/:businessId/ai/ask`: Grounded **Ask BlueHub AI** Q&A citing exact evidence, data gaps, and follow-up suggestions.
- **UI ([`/dashboard/business/intelligence`](file:///home/mike/BlueHub/apps/web/src/app/dashboard/business/intelligence/page.tsx) & [`business-intelligence-tabs.tsx`](file:///home/mike/BlueHub/apps/web/src/components/ai/business-intelligence-tabs.tsx)):** History selector sidebar + 5 organized tools (**Performance Analysis**, **Recommended Actions**, **Forecasts & Scenarios**, **Investment Readiness**, **Ask BlueHub AI**).

### Investor (`INVESTOR`)
- **Backend Services:** [`investor-ai.service.ts`](file:///home/mike/BlueHub/apps/api/src/ai/investor-ai.service.ts), [`investor-ai.controller.ts`](file:///home/mike/BlueHub/apps/api/src/ai/investor-ai.controller.ts)
- **Data Sources:** `InvestorProfile`, `InvestmentPreference`, `InvestorSectorPreference`, `ConnectionRequest`, `DataPermission`, `DataShareGrant`, and permitted enterprise profiles/analytics via `DiscoveryService`. Strictly excludes `PRIVATE` enterprises without an active grant.
- **Capabilities & Endpoints:**
  1. `POST /api/v1/investor/intelligence/match`: Evaluates `DISCOVERABLE` enterprises against investor mandate (`sector`, `county`, `stage`, `ticket range`, `partnership types`) returning qualitative alignment tiers (`Strong Alignment`, `Partial Alignment`, `Exploratory`) — never fabricated credit scores.
  2. `POST /api/v1/investor/intelligence/compare`: Side-by-side comparison of 2–4 permitted enterprises using consent-filtered financials, operational capacity, funding asks, and missing/unshared flags.
  3. `POST /api/v1/investor/intelligence/due-diligence`: Q&A assistant distinguishing `verifiedPlatformFacts` vs `businessDeclaredClaims` vs `missingOrUnsharedEvidence` + recommended verification questions.
  4. `POST /api/v1/investor/intelligence/connections`: Recommends unconnected discoverable enterprises aligned with partnership preferences with direct navigation to send connection requests.
- **UI ([`/dashboard/investor/intelligence`](file:///home/mike/BlueHub/apps/web/src/app/dashboard/investor/intelligence/page.tsx)):** Linked in investor navigation (`DashboardShell` & Investor Overview) with 4 dedicated tabs.

### Blue Economy Market Intelligence (`BUSINESS_OWNER`, `INVESTOR`, `ADMIN`)
- **Backend Services:** [`ecosystem-ai.service.ts`](file:///home/mike/BlueHub/apps/api/src/ai/ecosystem-ai.service.ts), [`ecosystem-ai.controller.ts`](file:///home/mike/BlueHub/apps/api/src/ai/ecosystem-ai.controller.ts), [`external-market-feeds.service.ts`](file:///home/mike/BlueHub/apps/api/src/ai/external-market-feeds.service.ts)
- **Data Sources:** Non-identifying aggregated `Sector`, `Business` counts/counties/visibility flags, `FinancialRecord` activity counts, active `Opportunity` rows, plus live public REST feeds from **Open-Meteo Marine API** (broad coastal hub coordinates only — no sensitive fishing locations) and **World Bank Open Data API v2** (`ER.FSH.AQUA.MT` & `ST.INT.ARVL`). Never leaks individual private ledgers.
- **Capabilities & Endpoints:** `GET /api/v1/intelligence/market` & `POST /api/v1/intelligence/market/refresh` providing sector activity summaries, cross-sector synergy opportunities (`EVIDENCE_LINKED` vs `ECOSYSTEM_HYPOTHESIS`), ecosystem gaps, live external coastal marine & macro sector benchmarks (with 30-min cache, `6s` timeout, and source/date stamping), plus remaining institutional integration notes (KMFRI / KNBS / KMA).
- **UI ([`market-intelligence-panel.tsx`](file:///home/mike/BlueHub/apps/web/src/components/ai/market-intelligence-panel.tsx) inside [`/dashboard/opportunities`](file:///home/mike/BlueHub/apps/web/src/app/dashboard/opportunities/page.tsx)):** Live aggregated sector cards, cross-sector cards, and refresh button.

### Platform Admin (`ADMIN`)
- **Backend Services:** `EcosystemAiService.getAdminIntelligence`, `GET /api/v1/admin/intelligence` & `POST /api/v1/admin/intelligence/refresh`
- **Data Sources:** Aggregated onboarding completion counts, profile completeness averages & common field gaps (excluding financial amounts), verification queue counts, discovery & share-grant adoption, connection conversion metrics, and county/sector representation gaps.
- **UI ([`/dashboard/admin/intelligence`](file:///home/mike/BlueHub/apps/web/src/app/dashboard/admin/intelligence/page.tsx)):** Linked in `ADMIN_NAV` (`Blue Economy AI`) with privacy guarantee banner and governance `StructuredInsightCard` outputs.

---

## 3. External Data & Configuration Notes
- **LLM Provider:** Live generation runs via `AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL`, and `AI_API_KEY` in backend `.env` (tested live with `gemini-3.5-flash-lite`).
- **External Macro Data:** Live public **Open-Meteo Marine** coastal hub conditions and **World Bank Open Data API v2** (`ER.FSH.AQUA.MT`, `ST.INT.ARVL`) benchmarks are active and displayed with exact source & timestamp/year attribution. National institutional feeds (KMFRI, KNBS, KMA) remain listed as future institutional partnerships.


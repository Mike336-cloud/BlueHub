# Product Requirements Document — BlueHub

## 1. Product Vision
**BlueHub** is an AI-powered Blue Economy business, market, and investment intelligence platform initially focused on Kenya's coastal region, engineered to expand across additional Blue Economy sectors and geographies.

**Tagline:** *Connecting Blue Economy Businesses to Intelligence, Markets and Investment.*

BlueHub is **not** a fisheries-only app, a fish marketplace, a generic business directory, a crowdfunding/return-guarantee platform, or a loan-approval engine. It is a multi-sector business intelligence, investment-readiness, and permissioned investor-discovery ecosystem.

## 2. Target Users & Roles
Each prototype account holds one primary role:
1. **Business Owner (`BUSINESS_OWNER`):** Registers an enterprise, selects a Blue Economy sector, maintains sector-specific profile data, records/imports sales/expense/operational data (KES default), views deterministic analytics, receives AI-assisted explanations, generates informational investment-readiness reports, manages granular sharing permissions, discovers market opportunities, and responds to investor connection requests.
2. **Investor (`INVESTOR`):** Registers an investor profile, sets sector/geographic/ticket preferences, browses `DISCOVERABLE` enterprises, reviews explicitly authorized data via active `DataShareGrant`s, saves businesses, browses opportunities, and submits connection requests.
3. **Administrator (`ADMIN`):** Views platform statistics, manages users/businesses/sectors/opportunities, moderates content, and inspects audit logs.

## 3. Prototype Sector Scope
The sector registry supports arbitrary future sectors without structural code changes. The prototype seeds two sectors:
- **Sector A — Fisheries, Aquaculture and Mariculture** (`fisheries-aquaculture-mariculture`): Fish processors, seafood traders, aquaculture farms, mariculture enterprises, cold-chain/distribution businesses. (Strictly avoids collecting precise productive fishing coordinates.)
- **Sector B — Coastal and Marine Tourism** (`coastal-marine-tourism`): Tour operators, coastal accommodation providers, marine excursion operators, diving & water-based tourism enterprises.

## 4. Core Functional Modules (Planned Across Phases 1–10)
1. **Authentication & Onboarding:** Argon2id password hashing, HTTP-only refresh cookie + short-lived access JWT, role-based onboarding gates.
2. **Sector Registry:** Central DB-backed sectors, categories, icons/identifiers, statuses, and JSON profile field schemas.
3. **Business Profile Management:** Common enterprise metadata + dynamic sector-specific profile sections + funding/partnership needs (`InvestmentProfile`).
4. **Business Records & CSV Import:** Sales, expense, operational, and inventory records in KES (multi-currency ready), strict CSV row validation with transparent error reporting.
5. **Business Intelligence & Analytics:** Deterministic TypeScript calculation of revenue, expenses, operating surplus, monthly trends, record completeness, and operational indicators.
6. **AI Intelligence Assistant:** Provider-independent assistant consuming backend-supplied single-business context, enforcing no numeric fabrication, explicit uncertainty/gaps, and graceful fallback when unconfigured.
7. **Investment-Readiness Reports:** Structured informational reports (with timestamp, analyzed period, data gaps, and non-audit disclaimers), previewable and exportable.
8. **Data Sharing & Permissions:** `PRIVATE`, `DISCOVERABLE`, and `SHARED_WITH_INVESTOR` controls with explicit grants, revocations, backend enforcement, and audit logs.
9. **Investor Discovery & Connections:** Filtered discovery of opted-in businesses, saved businesses, and `PENDING` / `ACCEPTED` / `DECLINED` / `WITHDRAWN` connection workflow.
10. **Market Opportunities & Admin:** Clearly labelled synthetic demonstration opportunities (`isDemoData: true`), sector management, moderation, and audit inspection.

## 5. Prototype Acceptance Criteria
- A fisheries or coastal tourism business can onboard, maintain records/CSV imports, inspect deterministic analytics, obtain AI explanations, generate an investment-readiness report, and control sharing permissions.
- An investor can onboard, set preferences, discover opted-in businesses, view only permitted data, and request a connection.
- Private data is never leaked across businesses or to unauthorized investors.
- All synthetic demonstration data is clearly labelled and never presented as verified live Kenyan business facts.


# API Specification — BlueHub

**Base Path:** `/api/v1`  
**Swagger / OpenAPI Docs (Implemented):** `/api/docs` (JSON at `/api/docs-json`)

## Conventions
- **Authentication:** Short-lived Bearer JWT access token (`Authorization: Bearer <token>`) and HTTP-only `SameSite=Lax` cookies (`bluehub_access`, `bluehub_refresh`).
- **Validation:** Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) rejects unknown/malformed payloads with `400 Bad Request`.
- **Pagination:** List endpoints accept `?page=1&limit=20` and return `{ data, meta: { total, page, limit, totalPages } }`.
- **Authorization:** Global `JwtAuthGuard` + `RolesGuard` + service-level `BusinessMember` checks. Endpoints without `@Public()` require authentication.

---

## Implemented Endpoints (Phase 2)

### Health (`/api/v1/health`)
- `GET /api/v1/health` (`@Public()`) — Verifies API readiness and PostgreSQL `SELECT 1` connectivity.

### Auth (`/api/v1/auth`)
- `POST /api/v1/auth/register` (`@Public()`, rate-limited) — Registers a `BUSINESS_OWNER` or `INVESTOR` (`ADMIN` self-registration rejected with `400`), hashes password with Argon2id, creates `UserProfile` + `RefreshToken`, sets HTTP-only cookies, and logs `USER_REGISTERED`.
- `POST /api/v1/auth/login` (`@Public()`, rate-limited) — Authenticates email/password, issues access token + HTTP-only cookies, logs `AUTH_LOGIN`.
- `POST /api/v1/auth/refresh` (`@Public()`) — Rotates `bluehub_refresh` cookie token; revokes entire token family on reuse detection (`AUTH_REFRESH_REUSE_DETECTED`).
- `POST /api/v1/auth/logout` (`@Public()`) — Revokes refresh token and clears session cookies.
- `GET /api/v1/auth/me` (Authenticated) — Returns sanitized current user, profile, owned/managed business summaries, and investor profile flag.

### Users (`/api/v1/users`)
- `GET /api/v1/users/me` (Authenticated) — Returns sanitized user and `UserProfile`.
- `PATCH /api/v1/users/me/profile` (Authenticated) — Updates `fullName`, `phone`, `county`, `town`, `bio`.
- `POST /api/v1/users/me/complete-onboarding` (Authenticated) — Validates role prerequisites (e.g., business owners must have at least one enterprise) and sets `onboardingCompleted: true`.

### Sectors (`/api/v1/sectors`)
- `GET /api/v1/sectors` (`@Public()`) — Lists active sectors ordered by `sortOrder` with active categories and `profileSchema`.
- `GET /api/v1/sectors/all` (`ADMIN`) — Lists all sectors regardless of status.
- `GET /api/v1/sectors/:slugOrId` (`@Public()`) — Returns a single active sector with categories and `profileSchema`.
- `POST /api/v1/sectors` (`ADMIN`) — Creates a new sector with Zod-validated `profileSchema`.
- `PATCH /api/v1/sectors/:id` (`ADMIN`) — Updates sector metadata, status, or `profileSchema`.
- `POST /api/v1/sectors/:id/categories` (`ADMIN`) — Adds a `BusinessCategory` under the sector.

### Businesses (`/api/v1/businesses`)
- `POST /api/v1/businesses` (`BUSINESS_OWNER`) — Creates enterprise, `BusinessMember(OWNER)`, default `DataPermission(PRIVATE)`, `InvestmentProfile`, optional dynamic `BusinessProfileData` validated against `Sector.profileSchema`, marks `onboardingCompleted: true`, and logs `BUSINESS_CREATED`.
- `GET /api/v1/businesses/mine` (`BUSINESS_OWNER`) — Lists non-archived enterprises where the user is a `BusinessMember`.
- `GET /api/v1/businesses/:id` (`BUSINESS_OWNER` member or `ADMIN`) — Returns enterprise details; rejects non-members and investors with `403`.
- `PATCH /api/v1/businesses/:id` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Updates core enterprise profile fields.
- `PUT /api/v1/businesses/:id/profile` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Validates dynamic `sectorData` against `Sector.profileSchema` and updates `InvestmentProfile`.
- `GET /api/v1/businesses/:id/completeness` (`BUSINESS_OWNER` member or `ADMIN`) — Deterministic profile completeness score and categorized missing fields.

---

## Implemented Endpoints (Phase 3)

### Business Records (`/api/v1/businesses/:businessId/records`)
- `POST /api/v1/businesses/:businessId/records` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Creates a `SALE`, `EXPENSE`, `OPERATIONAL`, or `INVENTORY` record (default currency `KES`), stripping forbidden precise coordinate keys from `metadata`.
- `GET /api/v1/businesses/:businessId/records` (`BUSINESS_OWNER` member or `ADMIN`) — Lists paginated, filtered non-archived records (`?recordType=&startDate=&endDate=&category=&search=&page=&limit=`).
- `PATCH /api/v1/businesses/:businessId/records/:recordId` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Updates an active record belonging to the target business.
- `DELETE /api/v1/businesses/:businessId/records/:recordId` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Soft-archives the record (`archivedAt`) and logs `FINANCIAL_RECORD_ARCHIVED` in `AuditLog`.

### CSV Imports (`/api/v1/businesses/:businessId/imports`)
- `POST /api/v1/businesses/:businessId/imports` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Multipart `.csv` upload (2 MB / 2000-row limits). Validates headers and every row (dates, types, amounts, currency, description), persists valid rows transactionally, and returns `{ status, totalRows, acceptedRows, rejectedRows, rowErrors }`.
- `GET /api/v1/businesses/:businessId/imports/template` (`BUSINESS_OWNER` member or `ADMIN`) — Downloads sample CSV template.
- `GET /api/v1/businesses/:businessId/imports` (`BUSINESS_OWNER` member or `ADMIN`) — Lists paginated CSV import summaries.
- `GET /api/v1/businesses/:businessId/imports/:importId` (`BUSINESS_OWNER` member or `ADMIN`) — Returns full import summary including rejected row errors.

### Analytics & Readiness Data Prep (`/api/v1/businesses/:businessId/analytics`)
- `GET /api/v1/businesses/:businessId/analytics` (`BUSINESS_OWNER` member or `ADMIN`) — Deterministic TypeScript calculation of `totalRevenue`, `totalExpenses`, `operatingSurplus`, `surplusMarginPercent`, `monthlyTrends`, category breakdowns, operational indicators, and `missingDataNotices` (`?startDate=&endDate=&currency=`). Withholds calculations when required data is missing or currencies are mixed.
- `GET /api/v1/businesses/:businessId/analytics/readiness-context` (`BUSINESS_OWNER` member or `ADMIN`) — Combines business profile, deterministic completeness, financial analytics, and explicit `identifiedDataGaps`.

---

## Implemented Endpoints (Phase 5)

### Data Sharing & Permissions (`/api/v1/businesses/:businessId/permissions`)
- `GET /api/v1/businesses/:businessId/permissions` (`BUSINESS_OWNER` member or `ADMIN`) — Returns `DataPermission` visibility (`PRIVATE` | `DISCOVERABLE`), category disclosure flags, active/revoked `DataShareGrant` records, and sharing `AuditLog` history.
- `PATCH /api/v1/businesses/:businessId/permissions` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Updates visibility and disclosure flags transactionally and writes `DATA_PERMISSION_UPDATED` to `AuditLog`.
- `POST /api/v1/businesses/:businessId/permissions/grants` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Issues/reactivates an explicit `SHARED_WITH_INVESTOR` `DataShareGrant`, creates an investor `Notification`, and writes `DATA_SHARE_GRANT_ISSUED` to `AuditLog`.
- `POST /api/v1/businesses/:businessId/permissions/grants/:grantId/revoke` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Revokes an active share grant and logs `DATA_SHARE_GRANT_REVOKED`.

### Business Owner Connections Inbox (`/api/v1/businesses/:businessId/connections`)
- `GET /api/v1/businesses/:businessId/connections` (`BUSINESS_OWNER` member or `ADMIN`) — Lists incoming investor connection requests for the business.
- `PATCH /api/v1/businesses/:businessId/connections/:requestId/respond` (`BUSINESS_OWNER` `OWNER`/`MANAGER` or `ADMIN`) — Accepts or declines a `PENDING` connection request, optionally issuing an active `DataShareGrant` with selected scopes, notifying the investor, and logging `CONNECTION_REQUEST_RESPONDED`.

---

## Implemented Endpoints (Phase 6)

### Investors (`/api/v1/investors`)
- `GET /api/v1/investors/me` (`INVESTOR`) — Returns authenticated investor profile, sector interests, and ticket/county/stage preferences.
- `PUT /api/v1/investors/me` (`INVESTOR`) — Upserts `InvestorProfile`, `InvestmentPreference`, and `InvestorSectorPreference` inside a transaction, marks `onboardingCompleted: true`, and logs `INVESTOR_PROFILE_UPDATED`.

### Permissioned Investor Discovery (`/api/v1/discovery`)
- `GET /api/v1/discovery/businesses` (`INVESTOR`, `ADMIN`) — Filters and paginates strictly `DISCOVERABLE` non-archived enterprises (`?sectorId=&categoryId=&county=&stage=&seekingFunding=&partnershipInterest=&search=&page=&limit=`). `PRIVATE` businesses are excluded.
- `GET /api/v1/discovery/businesses/:businessId` (`INVESTOR`, `ADMIN`) — Projects enterprise details strictly according to `DataPermission` flags and active `DataShareGrant` scopes (`FINANCIAL_SUMMARY`, `OPERATIONAL_METRICS`, `FUNDING_NEEDS`, `CONTACT_DETAILS`). Returns `403` for unpermitted `PRIVATE` enterprises and never exposes raw `FinancialRecord` rows.
- `GET /api/v1/discovery/saved`, `POST /api/v1/discovery/saved/:businessId`, `DELETE /api/v1/discovery/saved/:businessId` (`INVESTOR`) — Manages bookmarked discoverable enterprises.

### Investor Connections (`/api/v1/connections`)
- `POST /api/v1/connections` (`INVESTOR`) — Submits a `PENDING` connection request to a `DISCOVERABLE` enterprise (blocks duplicates and `PRIVATE` targets), notifies business owners, and logs `CONNECTION_REQUEST_CREATED`.
- `GET /api/v1/connections/mine` (`INVESTOR`) — Lists outgoing connection requests for the authenticated investor.
- `PATCH /api/v1/connections/:requestId/withdraw` (`INVESTOR`) — Withdraws a `PENDING` request and logs `CONNECTION_REQUEST_WITHDRAWN`.

### Notifications (`/api/v1/notifications`)
- `GET /api/v1/notifications` (Authenticated) — Paginated user notifications and `unreadCount`.
- `PATCH /api/v1/notifications/:id/read` & `POST /api/v1/notifications/read-all` (Authenticated) — Marks notifications read for the owner user.

---

## Implemented Endpoints (Phase 7)

### AI Business Intelligence (`/api/v1/businesses/:businessId/ai`)
- `POST /api/v1/businesses/:businessId/ai/insights` (`BUSINESS_OWNER`, `ADMIN`, rate-limited) — Assembles strictly single-business deterministic context (`ContextBuilderService`), invokes configured `AiProvider` with Zod validation (`aiPerformanceInsightSchema`), or falls back gracefully (`UNAVAILABLE_FALLBACK`) when `AI_API_KEY` is unconfigured/unavailable. Persists `AIReport` (`PERFORMANCE_SUMMARY`), logs `AI_INSIGHTS_GENERATED`, and never alters authoritative deterministic metrics.
- `GET /api/v1/businesses/:businessId/ai/insights` (`BUSINESS_OWNER` member or `ADMIN`) — Lists historical AI insight summaries for the enterprise.

### Investment-Readiness Reports (`/api/v1/businesses/:businessId/reports`)
- `POST /api/v1/businesses/:businessId/reports/readiness` (`BUSINESS_OWNER`, `ADMIN`, rate-limited) — Generates and persists an informational 11-section investment-readiness report (`AIReport` `INVESTMENT_READINESS`) with generation timestamp, analyzed date range, deterministic metrics snapshot, explicit data gaps, and non-audit disclaimer.
- `GET /api/v1/businesses/:businessId/reports` & `GET .../reports/:reportId` (`BUSINESS_OWNER` member or `ADMIN`) — Lists and retrieves stored readiness reports.
- `GET /api/v1/businesses/:businessId/reports/:reportId/export` (`BUSINESS_OWNER` member or `ADMIN`) — Streams a formatted PDF (`application/pdf`) of the readiness report.

---

## Implemented Endpoints (Phase 8)

### Market & Sector Opportunities (`/api/v1/opportunities`)
- `GET /api/v1/opportunities` (`BUSINESS_OWNER`, `INVESTOR`, `ADMIN`) — Lists and filters opportunities (`?sectorId=&opportunityType=&county=&search=&status=&page=&limit=`), returning explicit `isDemoData` and `sourceName`.
- `GET /api/v1/opportunities/:id` (`BUSINESS_OWNER`, `INVESTOR`, `ADMIN`) — Gets opportunity detail.
- `POST /api/v1/opportunities` & `PATCH /api/v1/opportunities/:id` (`ADMIN`) — Creates and moderates opportunity listings with `AuditLog`.

### Platform Administration (`/api/v1/admin`)
All `/api/v1/admin/*` endpoints strictly require `ADMIN` role:
- `GET /api/v1/admin/stats` — Live platform metrics (users, businesses, discoverable/demo counts, active sectors, opportunities, connections, AI reports).
- `GET /api/v1/admin/users` & `PATCH /api/v1/admin/users/:userId/status` — Lists sanitized user accounts and activates/suspends users (revoking refresh tokens on suspension and blocking self-suspension).
- `GET /api/v1/admin/businesses` & `PATCH /api/v1/admin/businesses/:businessId/moderation` — Lists enterprises and updates `verificationStatus` / archival state.
- `GET /api/v1/admin/audit-logs` — Paginated, filterable `AuditLog` inspection feed.

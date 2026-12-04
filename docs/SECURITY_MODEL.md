# Security Model — BlueHub

## 1. Authentication & Session Design
- **Password Hashing:** Argon2id via `argon2` with secure memory/time parameters. Plaintext passwords are never logged or persisted.
- **Session Strategy:** Short-lived JWT access token (`15m` default) delivered via both JSON response and HTTP-only `SameSite=Lax` cookie (`bluehub_access`, `path=/api/v1`), paired with an HTTP-only `SameSite=Lax` refresh cookie (`bluehub_refresh`, `path=/api/v1/auth`) backed by SHA-256 hashed `RefreshToken` rows in PostgreSQL supporting rotation and automatic family revocation on reuse detection.
- **No `localStorage` Secrets:** Sensitive tokens are never stored in browser `localStorage` or `sessionStorage`.

## 2. Role-Based Access Control (RBAC)
- Primary roles: `BUSINESS_OWNER`, `INVESTOR`, `ADMIN`.
- Every protected endpoint checks JWT validity and role guards on the server (`apps/api`). Frontend navigation hiding is strictly UX, never security.
- Onboarding completeness is enforced so users complete role-specific setup before accessing dashboard mutations.

## 3. Multi-Tenant Business Isolation & Consent-Driven Sharing
- **Owner/Member Isolation:** Every business resource (`BusinessProfileData`, `FinancialRecord`, `DataImport`, `AIReport`, `DataPermission`, `DataShareGrant`, `ConnectionRequest`) verifies that `req.user` is an authorized `BusinessMember` of that exact `businessId` (or an `ADMIN` on audited admin routes).
- **Visibility Tiers (`DataPermission` + `DataShareGrant`):**
  1. `PRIVATE`: Default state. Visible only to authorized `BusinessMember`s and `ADMIN` oversight. Excluded from investor discovery.
  2. `DISCOVERABLE`: Business opts into investor discovery. Only explicitly permitted summary fields (`shareFinancialSummary`, `shareOperationalMetrics`, `shareFundingNeeds`, `shareContactDetails`) are projected in discovery APIs. Raw `FinancialRecord` rows remain private.
  3. `SHARED_WITH_INVESTOR`: Explicit, revocable `DataShareGrant` tying a `Business` to a specific `InvestorProfile` and approved scopes. Revoking a grant immediately blocks future reads and logs to `AuditLog`.

## 4. Data Privacy & Sensitive Field Guardrails
- BlueHub explicitly avoids collecting precise productive fishing coordinates (GPS spots/reefs) or unnecessary personal identification numbers.
- CSV uploads enforce file extension/MIME checks, size limits, and strict row validation without executing formulas or leaking parser internals.
- AI context builders are scoped to a single authorized business and never include another enterprise's records.

## 5. Auditability & Hardening
- `AuditLog` records logins, failed privilege attempts where appropriate, permission changes, grant creations/revocations, connection status updates, and admin moderation actions.
- Production hardening includes strict CORS origin allowlists, rate limiting on auth/AI endpoints, Helmet security headers, and sanitized exception responses.


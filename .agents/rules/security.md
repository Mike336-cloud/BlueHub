---
trigger: always_on
description: Authentication, RBAC, IDOR protection, data-sharing permissions, and privacy guardrails.
---

# Security Rules

1. **Password & Token Security:** Hash passwords with Argon2id. Use HTTP-only, Secure (in prod), SameSite cookies for refresh/session tokens. Never store sensitive auth tokens in `localStorage` and never expose secrets in `apps/web`.
2. **Server-Side RBAC & Ownership:** Enforce role checks (`BUSINESS_OWNER`, `INVESTOR`, `ADMIN`) and business membership checks in NestJS guards and services. Never trust client-supplied `userId` or `businessId` without verifying ownership or explicit `DataShareGrant`.
3. **Consent-Driven Investor Access:** Investors may only view `DISCOVERABLE` public summaries or specific data categories explicitly authorized via an active, non-revoked `DataShareGrant` (`PRIVATE`, `DISCOVERABLE`, `SHARED_WITH_INVESTOR`).
4. **Upload & Input Safety:** Enforce MIME/extension checks, size limits, and strict row-by-row validation on CSV uploads. Reject and report invalid rows transparently.
5. **Rate Limiting & CORS:** Apply throttling on auth and AI endpoints and configure explicit CORS origins with credentials.
6. **Audit Logging:** Record security-relevant actions (logins, role/status changes, permission grants/revocations, connection status updates, admin moderation) in `AuditLog`.


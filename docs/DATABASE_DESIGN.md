# Database Design — BlueHub

## 1. Design Principles
- **Database:** PostgreSQL with Prisma ORM and versioned SQL migrations.
- **Relational Core + Controlled JSONB:** Core identity, financial, permission, connection, and audit entities are strictly normalized with foreign keys and composite indexes. Sector-specific attributes (`Sector.profileSchema`, `BusinessProfileData.data`, `FinancialRecord.metadata`) use JSONB validated at the application layer against sector schemas.
- **Monetary Precision:** Financial amounts use `Decimal(14, 2)` with explicit ISO currency codes (default `KES`).
- **Soft Archival & Auditability:** Critical records use archival timestamps/statuses rather than silent hard deletes; sensitive mutations emit `AuditLog` entries.
- **Demo Transparency:** Seeded demonstration rows carry `isDemoData: true`.

## 2. Entity Relationship Overview

```mermaid
erDiagram
    User ||--o| UserProfile : has
    User ||--o{ RefreshToken : owns
    User ||--o{ BusinessMember : belongs_to
    User ||--o| InvestorProfile : has

    Sector ||--o{ BusinessCategory : contains
    Sector ||--o{ Business : classifies
    BusinessCategory ||--o{ Business : sub_classifies

    Business ||--o{ BusinessMember : staffed_by
    Business ||--o| BusinessProfileData : sector_details
    Business ||--o| InvestmentProfile : funding_needs
    Business ||--o| DataPermission : visibility_settings
    Business ||--o{ FinancialRecord : records
    Business ||--o{ DataImport : imports
    Business ||--o{ AIReport : reports
    Business ||--o{ DataShareGrant : grants
    Business ||--o{ ConnectionRequest : receives
    Business ||--o{ SavedBusiness : saved_in

    DataImport ||--o{ FinancialRecord : creates

    InvestorProfile ||--o| InvestmentPreference : configures
    InvestorProfile ||--o{ InvestorSectorPreference : targets
    Sector ||--o{ InvestorSectorPreference : preferred_by
    InvestorProfile ||--o{ SavedBusiness : bookmarks
    InvestorProfile ||--o{ ConnectionRequest : sends
    InvestorProfile ||--o{ DataShareGrant : receives

    Sector ||--o{ Opportunity : scopes
    User ||--o{ AuditLog : triggers
    User ||--o{ Notification : receives
```

## 3. Core Entities & Responsibilities
### Identity & Access
- `User`: Email, Argon2id `passwordHash`, primary `role` (`BUSINESS_OWNER` | `INVESTOR` | `ADMIN`), `status` (`ACTIVE` | `SUSPENDED` | `PENDING_VERIFICATION`), `onboardingCompleted`.
- `UserProfile`: Full name, phone, coastal county/town, avatar/bio metadata.
- `RefreshToken`: Hashed refresh token family for rotation, revocation, expiry, and IP/user-agent tracking.

### Sectors & Businesses
- `Sector`: `id`, `slug`, `name`, `description`, `icon`, `status` (`ACTIVE` | `DRAFT` | `ARCHIVED`), `profileSchema` (JSONB field schema), `sortOrder`.
- `BusinessCategory`: `id`, `sectorId`, `slug`, `name`, `description`, `status`.
- `Business`: Core profile (`name`, `slug`, `description`, `sectorId`, `categoryId`, `yearEstablished`, `stage`, `county`, `town`, `productsServices`, `targetCustomers`, `websiteUrl`, `contactEmail`, `contactPhone`, `employeeCount`, `operationalCapacity`, `verificationStatus`, `isDemoData`, `archivedAt`). Never stores precise productive fishing coordinates.
- `BusinessMember`: Maps `User` to `Business` with member role (`OWNER` | `MANAGER` | `VIEWER`).
- `BusinessProfileData`: 1:1 with `Business` storing validated sector-specific JSONB payload (`data`) + schema version.
- `InvestmentProfile`: 1:1 with `Business` storing `growthObjectives`, `seekingFunding`, `fundingAmountMin`, `fundingAmountMax`, `currency`, `fundingPurpose`, `partnershipInterests`, `readinessScore`.

### Business Intelligence
- `FinancialRecord`: `businessId`, `recordType` (`SALE` | `EXPENSE` | `OPERATIONAL` | `INVENTORY`), `amount` (`Decimal(14,2)`), `currency` (default `KES`), `recordDate`, `category`, `description`, `metadata` (JSONB), `dataImportId`, `isDemoData`, `archivedAt`.
- `DataImport`: Tracks CSV upload `fileName`, `status`, `totalRows`, `acceptedRows`, `rejectedRows`, `rowErrors` (JSONB), `uploadedByUserId`.
- `AIReport`: Stores `reportType` (`PERFORMANCE_SUMMARY` | `INVESTMENT_READINESS`), `status` (`GENERATED` | `UNAVAILABLE_FALLBACK`), `periodStart`, `periodEnd`, `metricsSnapshot` (JSONB), `narrativeContent` (JSONB), `disclaimer`, `generatedAt`.
*(Note: A materialized `BusinessMetric` table is intentionally deferred until query scale warrants pre-aggregation; deterministic calculations query indexed `FinancialRecord` rows directly so metrics never go stale.)*

### Investor Discovery, Permissions & Opportunities
- `InvestorProfile`: `userId`, `organizationName`, `investorType`, `bio`, `county`, `websiteUrl`, `isDemoData`.
- `InvestmentPreference`: `investorProfileId`, `preferredCounties` (String[]), `preferredStages` (BusinessStage[]), `minTicketKes`, `maxTicketKes`, `partnershipTypes` (String[]).
- `InvestorSectorPreference`: Join table between `InvestorProfile` and `Sector` for fast SQL filtering.
- `DataPermission`: 1:1 with `Business` controlling `visibility` (`PRIVATE` | `DISCOVERABLE`), `shareFinancialSummary`, `shareOperationalMetrics`, `shareFundingNeeds`, `shareContactDetails`.
- `DataShareGrant`: Explicit `SHARED_WITH_INVESTOR` authorization for a specific `businessId` + `investorProfileId`, recording granted scopes (`scopes`), `status` (`ACTIVE` | `REVOKED`), `grantedAt`, `revokedAt`, `grantedByUserId`.
- `ConnectionRequest`: `businessId`, `investorProfileId`, `status` (`PENDING` | `ACCEPTED` | `DECLINED` | `WITHDRAWN`), `message`, `responseNote`, `respondedAt`.
- `SavedBusiness`: Unique bookmark `(investorProfileId, businessId)`.
- `Opportunity`: `title`, `description`, `sectorId`, `categoryLabel`, `opportunityType`, `eligibilityCriteria`, `sourceName`, `sourceUrl`, `publishedAt`, `expiresAt`, `status`, `isDemoData`.

### Governance
- `AuditLog`: `actorUserId`, `businessId`, `action`, `targetType`, `targetId`, `metadata` (JSONB), `ipAddress`, `createdAt`.
- `Notification`: `userId`, `type`, `title`, `body`, `readAt`, `metadata` (JSONB), `createdAt`.


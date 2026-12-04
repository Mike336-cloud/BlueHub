---
trigger: always_on
description: PostgreSQL, Prisma schema, migration, indexing, and data integrity rules.
---

# Database Rules

1. **Migrations Only:** All schema changes must go through Prisma migrations (`prisma migrate dev` / `prisma migrate deploy`). Never alter production schemas manually.
2. **Referential Integrity & Indexes:** Define explicit foreign keys, unique constraints, and composite indexes for tenant/business queries (`businessId`, `recordDate`, `status`, `sectorId`).
3. **Controlled Flexibility:** Use JSONB only for validated sector-specific attributes (`BusinessProfileData`, `FinancialRecord.metadata`, `Sector.profileSchema`)—keep core relational entities normalized.
4. **Soft Deletion / Archival:** Never silently destroy critical financial or audit records. Use status flags or archival timestamps (`archivedAt`, `deletedAt`) where appropriate and log sensitive mutations.
5. **Demo Data Labelling:** Tag all seeded prototype records with `isDemoData: true` (or explicit demonstration flags) and keep seeding idempotent and development-scoped for resets.


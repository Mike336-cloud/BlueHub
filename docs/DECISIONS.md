# Architectural Decisions Record — BlueHub

## ADR-001: pnpm Monorepo with Modular Monolith Backend
- **Decision:** Structure BlueHub as a pnpm monorepo (`apps/web`, `apps/api`, `packages/shared`) with a NestJS modular monolith backend.
- **Rationale:** Separates UI, API, and shared Zod/TypeScript contracts cleanly while avoiding distributed-system overhead during prototype delivery.
- **Trade-offs:** All backend modules deploy together; mitigated by strict NestJS module boundaries without circular imports.

## ADR-002: Sector Registry with Validated JSONB Profile Data
- **Decision:** Model `Sector` and `BusinessCategory` relationally, store sector-specific field definitions in `Sector.profileSchema` (JSONB), and persist enterprise answers in `BusinessProfileData.data` (JSONB) validated against Zod/JSON schemas.
- **Rationale:** Adding future Blue Economy sectors (e.g., Maritime Transport, Marine Safety) requires seeding/configuring a new `Sector` row rather than schema migrations or frontend code rewrites.
- **Trade-offs:** Sector attributes are not individual SQL columns; core filterable attributes (`county`, `stage`, `sectorId`, `categoryId`, `seekingFunding`) remain normalized relational columns for fast indexed queries.

## ADR-003: Single Primary Role per Account for Prototype
- **Decision:** Store `role` (`BUSINESS_OWNER`, `INVESTOR`, `ADMIN`) directly on `User` alongside `BusinessMember` for enterprise team extensibility.
- **Rationale:** Matches prototype requirements ("An account should have one primary role for the prototype") and keeps RBAC guards straightforward while allowing multiple team members per business later.

## ADR-004: Deterministic Analytics Computed on Demand (Defer `BusinessMetric` Materialization)
- **Decision:** Compute revenue, expenses, surplus, trends, and completeness dynamically from indexed `FinancialRecord` queries in TypeScript rather than maintaining a separate `BusinessMetric` cache table in Phase 1.
- **Rationale:** Eliminates metric cache invalidation bugs during record edits and CSV imports while keeping calculations 100% deterministic and auditable. Can be materialized later if dataset volume requires it.

## ADR-005: Separate `InvestmentProfile` (Business Ask) and `InvestorProfile` / `InvestmentPreference` (Investor Criteria)
- **Decision:** Separate a business's funding/growth ask (`InvestmentProfile`) from its core registration (`Business`) and from investor discovery criteria (`InvestorProfile` + `InvestmentPreference`).
- **Rationale:** Keeps privacy/permission projection clean so discovery can expose or withhold funding needs independently of operational metrics.

## ADR-006: Prisma 6 + PostgreSQL 18 Compatibility
- **Decision:** Use Prisma ORM (`^6.x`) with PostgreSQL 18 on Node.js 24 LTS.
- **Rationale:** Prisma 6 provides mature CommonJS/TypeScript compatibility with NestJS without requiring experimental adapter configs.

## ADR-007: Isolated Docker PostgreSQL on Host Port 5433
- **Decision:** Run BlueHub's Docker Compose PostgreSQL 16 container on host port `5433` (configurable via `POSTGRES_PORT`, mapped to container `5432`).
- **Rationale:** Avoids port conflicts with any host-level PostgreSQL service on `5432` while maintaining a dedicated, isolated development database volume (`bluehub_pgdata`).


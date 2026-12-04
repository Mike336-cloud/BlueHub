# BlueHub — Project Instructions

**BlueHub** is an AI-powered Blue Economy business, market, and investment intelligence platform initially focused on Kenya's coastal region, built as a sector-agnostic TypeScript pnpm monorepo.

## Core Identity & Scope

- **Prototype sectors:** Fisheries, Aquaculture & Mariculture (`fisheries-aquaculture-mariculture`) and Coastal & Marine Tourism (`coastal-marine-tourism`), driven by a database-backed sector registry rather than hardcoded sector logic.
- **User roles:** `BUSINESS_OWNER`, `INVESTOR`, `ADMIN` (one primary role per account for the prototype).
- **Default currency:** `KES` (extensible to multi-currency).
- **Synthetic data rule:** All seeded enterprises, financial records, metrics, and opportunities must be clearly flagged and labelled as demonstration data (`isDemoData: true`). Never present synthetic data as real Kenyan business facts.

## Monorepo Layout

- `apps/web` — Next.js App Router frontend (React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod, Recharts)
- `apps/api` — NestJS REST API (`/api/v1`) with Prisma ORM & PostgreSQL
- `packages/shared` — Shared TypeScript types, Zod schemas, enums, and sector schema definitions
- `docs/` — Living product, architecture, database, API, security, roadmap, and decision docs
- `.agents/` — Workspace rules, reusable skills, and specialized agent roles

## Working Protocol

1. **Read before writing:** Inspect relevant `docs/` files and existing code before implementing or modifying a module.
2. **Phased delivery:** Follow the phased roadmap in `docs/IMPLEMENTATION_PLAN.md`. Complete acceptance checks and update docs at the end of every phase.
3. **Deterministic financial truth:** All revenue, expense, surplus, completeness, and operational calculations live in deterministic TypeScript services. AI explains supplied context and must never invent or alter authoritative figures.
4. **Backend-enforced privacy:** Every business record, analytics, report, and investor discovery query enforces ownership, role, and `DataPermission` / `DataShareGrant` checks in NestJS guards and services—never rely on frontend hiding.
5. **Sensitive data guardrails:** Never collect or expose precise productive fishing coordinates or unnecessary personal identifiers.
6. **Documentation accuracy:** Never document unimplemented features as complete; keep `docs/` synchronized with reality.


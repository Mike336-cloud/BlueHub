---
trigger: always_on
description: Modular monolith, sector-agnostic registry, and monorepo boundary rules for BlueHub.
---

# Architecture Rules

1. **Modular Monolith (`apps/api`):** Organize backend code into cohesive NestJS feature modules (`auth`, `users`, `sectors`, `businesses`, `records`, `analytics`, `ai`, `reports`, `investors`, `discovery`, `permissions`, `connections`, `opportunities`, `notifications`, `admin`, `audit`). Avoid circular module dependencies.
2. **Thin Controllers, Rich Services:** Controllers handle HTTP routing, DTO validation, auth guards, and Swagger metadata. Business logic and authorization checks live in services.
3. **Sector-Agnostic Design:** Never hardcode sector-specific branches across core services or UI pages. Drive sector categories and custom profile fields from the `Sector` registry and validated JSON schemas in `packages/shared`.
4. **Shared Package Discipline:** Put shared enums, DTO schemas, sector field definitions, and API response contracts in `packages/shared`. Never import NestJS or Prisma runtime code into `packages/shared` or `apps/web`.
5. **AI Separation:** Keep AI provider adapters and prompt orchestration isolated in the AI module (`apps/api/src/ai`). Core business and financial modules must function cleanly without an AI API key.


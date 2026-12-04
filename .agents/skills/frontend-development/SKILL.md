---
name: frontend-development
description: >-
  Build Next.js App Router pages, reusable shadcn/ui components, React Hook Form
  + Zod forms, TanStack Query hooks, and Recharts visualizations. Use for
  Phases 4, 5, 6, 8 frontend work.
---

# Frontend Development Skill

## When to Use
- Implementing public marketing/onboarding pages or role-specific dashboards (`BUSINESS_OWNER`, `INVESTOR`, `ADMIN`) in `apps/web`.
- Creating reusable UI primitives, sector-driven dynamic forms, charts, and API client hooks.

## Required Inputs
- Backend endpoints verified in `docs/API_SPECIFICATION.md`.
- Shared types/schemas from `@bluehub/shared`.
- Visual design system (deep navy, ocean blue, teal accents, light neutrals).

## Step-by-Step Procedure
1. Review backend contracts and user journeys in `docs/PRODUCT_REQUIREMENTS.md` and `docs/API_SPECIFICATION.md`.
2. Ensure API client helpers send credentials (`credentials: 'include'`) for HTTP-only cookie sessions and handle 401/403/validation errors gracefully.
3. Build or reuse components under `apps/web/src/components/` (layout, navigation, forms, charts, tables, status badges, empty/loading/error states).
4. Render sector-specific profile fields dynamically from the `Sector` registry metadata rather than hardcoding sector conditionals.
5. Connect views to real backend endpoints via TanStack Query; never display hardcoded metrics as live data.
6. Verify responsive behavior (mobile/tablet/desktop), keyboard navigation, and accessible labels.

## Files It May Modify
- `apps/web/src/**`
- `packages/shared/src/**` (if shared UI validation schemas need refinement)

## Validation Requirements
- `pnpm --filter @bluehub/web typecheck`
- `pnpm --filter @bluehub/web lint`
- `pnpm --filter @bluehub/web build`
- Manual or automated browser check confirming zero broken links, working forms, and real API state.

## Expected Outputs
- Clean, responsive Next.js routes and reusable components wired to live API endpoints.

## Completion Criteria
- Users can complete end-to-end flows with clear feedback, validation errors, and zero dead buttons.

## Failure and Recovery Procedure
- **Hydration mismatch or SSR auth flash:** Separate server shell from client authenticated state or fetch session cleanly on mount/middleware without reading `localStorage` tokens.
- **CORS / cookie issues:** Verify `CORS_ORIGIN` in `apps/api` matches `NEXT_PUBLIC_APP_URL` and `credentials: 'include'` is enabled.


---
trigger: always_on
description: Next.js App Router, shadcn/ui, state management, and UX consistency rules.
---

# Frontend Rules

1. **Design Identity:** Use a clean, credible coastal enterprise SaaS aesthetic (deep navy, ocean blue, teal accents, crisp light neutrals). Avoid noisy gradients, excessive animations, or cluttered cards.
2. **No Fake Controls:** Every visible button, link, and filter must perform a real action. Never leave placeholder or dead UI controls.
3. **No Hardcoded Metrics:** Dashboard metrics, charts, and lists must come from backend API responses (via TanStack Query) and render real loading, empty, and error states.
4. **Validated Forms:** Use React Hook Form + Zod schemas (shared from `packages/shared` where applicable) with accessible labels and clear field-level error messages.
5. **Component Modularity:** Keep page files focused on routing and composition; place reusable UI, domain cards, tables, forms, and charts in organized component directories.
6. **Responsive & Accessible:** Support desktop, tablet, and mobile viewports with keyboard-accessible navigation and dialogs.


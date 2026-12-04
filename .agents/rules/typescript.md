---
trigger: always_on
description: TypeScript strictness, validation, and code quality standards across all BlueHub packages.
---

# TypeScript Rules

1. **Strict Mode Everywhere:** Enable `"strict": true`, `"noUncheckedIndexedAccess": true`, and `"noImplicitOverride": true` across base `tsconfig.json` and workspace packages.
2. **No Unsafe Escapes:** Avoid `any`, `@ts-ignore`, and unvalidated type assertions (`as Foo`). Use `unknown` with Zod parsing or explicit type guards at system boundaries.
3. **Explicit Contracts:** Define explicit return types on exported service methods and shared library functions.
4. **Clean, Non-Duplicated Logic:** Extract shared helpers instead of duplicating validation, formatting, or mapping code. Keep functions small and single-purpose with early returns.
5. **Currency & Precision:** Represent monetary amounts cleanly (e.g., numeric/decimal in PostgreSQL, serialized deterministically) and never perform floating-point arithmetic blindly without rounding/precision rules.


---
name: ai-integration
description: >-
  Implement the provider-independent AI intelligence module, deterministic
  context assembly, safe prompts, structured response validation, investment
  readiness summaries, and graceful fallback when no API key is configured.
  Use during Phase 7.
---

# AI Integration Skill

## When to Use
- Implementing or updating `apps/api/src/ai` or `apps/api/src/reports`.
- Adding AI-assisted business insights, missing-data commentary, or investment-readiness report narratives.

## Required Inputs
- Deterministic analytics outputs from `AnalyticsService`.
- Single-business authorized profile and operational context (strictly tenant-isolated).
- Provider configuration env vars (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`).

## Step-by-Step Procedure
1. Define the `AiProvider` interface and provider adapter(s) isolated behind a NestJS injection token.
2. Build a `ContextBuilderService` that collects ONLY authorized data for the single target business and pre-computes all deterministic financial totals, trends, and completeness gaps in TypeScript.
3. Construct system/user prompts that explicitly forbid inventing numbers, forbid return guarantees or loan approvals, and require separating recorded facts from AI observations and missing-data notes.
4. Validate structured JSON responses from the AI provider using Zod; reject or sanitize malformed outputs.
5. Implement deterministic fallback behavior when `AI_API_KEY` is absent or the upstream provider fails: return a clear `status: 'UNAVAILABLE_FALLBACK'` state with clearly labelled deterministic demonstration insights—never pretend an LLM call succeeded.
6. Persist generated insights/reports (`AIReport`) with generation timestamp, analysed date range, disclaimer, and deterministic metrics snapshot.
7. Write tests verifying prompt isolation, missing-key fallback, and numeric non-mutation.

## Files It May Modify
- `apps/api/src/ai/**`
- `apps/api/src/reports/**`
- `packages/shared/src/**` (AI response & report schemas)
- `docs/API_SPECIFICATION.md`, `docs/SECURITY_MODEL.md`

## Validation Requirements
- `pnpm --filter @bluehub/api test` (including AI fallback, schema validation, and isolation specs)
- Manual check with `AI_API_KEY` unset confirming the app remains fully functional with clear unavailable/fallback messaging.

## Expected Outputs
- Provider-agnostic AI intelligence module and informational investment-readiness report generator.

## Completion Criteria
- AI never computes or modifies authoritative financial figures.
- All outputs carry informational disclaimers and explicitly identify data gaps.

## Failure and Recovery Procedure
- **Provider timeout/rate limit/invalid JSON:** Catch errors cleanly, log sanitized diagnostic metadata, and return the deterministic fallback state with a user-safe notice.


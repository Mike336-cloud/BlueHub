---
trigger: always_on
description: Strict truthfulness, determinism, privacy, and fallback rules for the BlueHub AI assistant.
---

# AI Integrity Rules

1. **Deterministic Calculations Only:** All financial figures (total revenue, expenses, operating surplus, monthly trends, completeness scores) must be computed in TypeScript backend services before calling any LLM. AI must never calculate or alter authoritative numbers.
2. **No Fabrication:** Prompts and post-processing must enforce that AI only references supplied backend context, explicitly flags missing data, and never invents financial figures, certifications, or market statistics.
3. **Clear Attribution & Disclaimers:** Clearly label AI outputs as AI-generated informational insights—never as verified financial audits, credit ratings, investment advice, or return guarantees.
4. **Strict Tenant Isolation:** Never include data from another business, unshared private records, or unauthorized investor details in an AI prompt context.
5. **Provider Abstraction & Graceful Fallback:** Route all LLM calls through an `AiProvider` interface configured via environment variables. When no API key is configured or the provider fails, return a clear unavailable/fallback state with deterministic summary examples instead of faking an AI response.


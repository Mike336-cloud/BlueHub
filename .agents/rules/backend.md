---
trigger: always_on
description: NestJS API conventions, validation, pagination, error handling, and OpenAPI documentation rules.
---

# Backend Rules

1. **Versioned API Prefix:** Serve all application endpoints under `/api/v1`.
2. **Global Validation & DTOs:** Validate every request body, query, and path parameter. Strip unknown properties (`whitelist: true`) and reject malformed payloads with `400 Bad Request`.
3. **Consistent Responses & Pagination:** Return consistent JSON envelopes and paginated list structures (`data`, `meta: { total, page, limit, totalPages }`). Never return raw Prisma models containing password hashes, tokens, or internal fields.
4. **Centralized Exception Handling:** Use NestJS exception filters so errors return sanitized, predictable JSON payloads without leaking stack traces or SQL details in production.
5. **Swagger / OpenAPI:** Annotate all controllers and DTOs with `@nestjs/swagger` decorators so `/api/docs` stays accurate.
6. **Transactional Integrity:** Wrap multi-step database writes (e.g., registration + profile creation, CSV import batches, permission grant + audit log, connection acceptance) in `prisma.$transaction`.


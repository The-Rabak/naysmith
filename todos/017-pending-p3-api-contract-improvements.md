---
status: pending
priority: p3
issue_id: "017"
tags: [code-review, api, typescript, swagger]
dependencies: []
---

# API Contract Improvements

## Problem Statement
API controllers return raw Prisma query results directly, coupling the API contract to the database schema. Swagger documentation is incomplete. Several anti-patterns in type contracts.

## Findings
- No response DTOs — Prisma models leak directly (words, users, households, devices controllers)
- `AuthResponseDto` has no `@ApiProperty()` decorators — Swagger shows empty response schema
- Missing `@ApiBearerAuth()` on words, users, households, events controllers — Swagger doesn't show auth requirement
- API leaks raw Prisma `_sum` shape in analytics word breakdown (internal Prisma structure)
- `Roles` decorator accepts `string[]` instead of `UserRole` enum — no type safety
- `JwtPayload.role` is `string` not `UserRole` — same issue
- `analytics.service.ts:31` — `granularity.toUpperCase() as 'DAILY' | 'WEEKLY'` unsafe cast
- Found by: rabak-typescript-reviewer, architecture-strategist, rabak-nest-reviewer

## Proposed Solutions

### Option 1: Incremental improvements (Recommended)
1. Add `@ApiBearerAuth()` to authenticated controllers
2. Add `@ApiProperty()` to `AuthResponseDto`
3. Change `Roles` decorator to use `UserRole` enum
4. Transform Prisma groupBy output in analytics service before returning
5. Use mapping object for granularity→period conversion

**Effort:** 3 hours  |  **Risk:** Low

### Option 2: Full response DTO layer
**Approach:** Create response DTOs for every controller method and map Prisma results.
**Pros:** Complete API stability, full Swagger docs
**Cons:** Significant effort for early-stage app
**Effort:** 6-8 hours  |  **Risk:** Low

## Technical Details
**Affected files:**
- Multiple controllers — add decorators
- `apps/api/src/common/decorators/roles.decorator.ts` — use UserRole
- `apps/api/src/auth/strategies/jwt.strategy.ts` — JwtPayload.role type
- `apps/api/src/analytics/analytics.service.ts` — transform output
- `apps/api/src/auth/dto/auth-response.dto.ts` — add ApiProperty

## Acceptance Criteria
- [ ] Swagger shows auth requirement on protected endpoints
- [ ] AuthResponseDto has Swagger annotations
- [ ] Roles decorator uses UserRole enum
- [ ] Analytics word breakdown uses clean DTO (no _sum)
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

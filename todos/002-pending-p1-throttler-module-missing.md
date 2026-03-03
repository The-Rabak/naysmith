---
status: pending
priority: p1
issue_id: "002"
tags: [code-review, security, rate-limiting]
dependencies: []
---

# Rate Limiting Dead Code — ThrottlerModule Never Registered

## Problem Statement
`@Throttle()` decorators on auth and event ingestion endpoints are silently ignored. `ThrottlerModule` is never imported in `app.module.ts` and `ThrottlerGuard` is never registered as `APP_GUARD`. **Zero rate limiting in production — brute-force attacks are unmitigated.**

## Findings
- `@Throttle()` on `auth.controller.ts:18,28,35` (5 req/min) and `events.controller.ts:24` (1000/min) — all dead code
- `@nestjs/throttler` is in `package.json:38` but module never configured
- No `ThrottlerModule.forRoot()` anywhere in the codebase
- No `ThrottlerGuard` registered as `APP_GUARD`
- Found by: rabak-nest-reviewer, security-sentinel, architecture-strategist

## Proposed Solutions

### Option 1: Register ThrottlerModule globally (Recommended)
**Approach:** Add `ThrottlerModule.forRoot()` to `app.module.ts` imports and `ThrottlerGuard` as `APP_GUARD`.
```typescript
ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]), // global default
{ provide: APP_GUARD, useClass: ThrottlerGuard },
```
**Pros:** Activates all existing `@Throttle()` decorators immediately, ~15 min fix
**Cons:** Requires Redis or memory store for distributed deployments
**Effort:** 15 min  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/src/app.module.ts` — add ThrottlerModule import + APP_GUARD provider

## Acceptance Criteria
- [ ] `ThrottlerModule.forRoot()` registered in AppModule
- [ ] `ThrottlerGuard` registered as APP_GUARD
- [ ] Auth endpoints respect `@Throttle({ default: { limit: 5, ttl: 60000 } })`
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

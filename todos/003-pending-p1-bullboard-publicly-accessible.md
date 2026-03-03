---
status: pending
priority: p1
issue_id: "003"
tags: [code-review, security, access-control]
dependencies: []
---

# BullBoard Dashboard Publicly Accessible

## Problem Statement
BullBoard is mounted at `/admin/queues` as raw Express middleware, bypassing NestJS's guard pipeline entirely. **Any unauthenticated user can view queue internals, job payloads (with userId, deviceId, wordConfigId), retry/delete jobs.**

## Findings
- `queue.module.ts:30-33` — BullBoard mounted via `ExpressAdapter`, outside NestJS guard chain
- Global `JwtAuthGuard` and `AdminGuard` do NOT apply to Express middleware routes
- Job payloads expose: userId, deviceId, wordConfigId, confidence, detectedAt
- Found by: rabak-nest-reviewer, security-sentinel, architecture-strategist

## Proposed Solutions

### Option 1: Disable in production (Recommended)
**Approach:** Conditionally register BullBoardModule only in non-production environments.
```typescript
...(process.env.NODE_ENV !== 'production' ? [BullBoardModule.forRoot({ route: '/admin/queues', adapter: ExpressAdapter })] : []),
```
**Pros:** Zero attack surface in production, simple
**Cons:** No queue monitoring in production
**Effort:** 15 min  |  **Risk:** Low

### Option 2: Add Express basic auth middleware
**Approach:** Protect the route with HTTP Basic Auth in `main.ts`.
**Pros:** Keeps monitoring in production
**Cons:** Requires additional credentials management
**Effort:** 30 min  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/src/queue/queue.module.ts` — conditional BullBoard registration
- `apps/api/src/main.ts` — (only if Option 2)

## Acceptance Criteria
- [ ] `/admin/queues` is NOT accessible without authentication
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

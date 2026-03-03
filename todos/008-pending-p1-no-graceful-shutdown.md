---
status: pending
priority: p1
issue_id: "008"
tags: [code-review, reliability, infrastructure]
dependencies: []
---

# No Graceful Shutdown Hooks

## Problem Statement
`app.enableShutdownHooks()` is never called. On SIGTERM/SIGINT, PrismaService.onModuleDestroy() and BullMQ worker cleanup never fire. Database connections leak on every restart.

## Findings
- `main.ts` — no `enableShutdownHooks()` call after app creation
- PrismaService and BullMQ workers need cleanup signals
- Found by: rabak-nest-reviewer

## Proposed Solutions

### Option 1: Add enableShutdownHooks (Recommended)
**Approach:** Add `app.enableShutdownHooks()` before `app.listen()`.
**Effort:** 5 min  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/src/main.ts`

## Acceptance Criteria
- [ ] `enableShutdownHooks()` called in bootstrap
- [ ] PrismaService disconnects on shutdown
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

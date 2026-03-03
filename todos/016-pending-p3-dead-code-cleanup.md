---
status: pending
priority: p3
issue_id: "016"
tags: [code-review, simplicity, cleanup]
dependencies: []
---

# Dead Code Cleanup

## Problem Statement
Multiple unused files and code across the codebase. Dead code adds confusion and maintenance burden.

## Findings
- `apps/api/src/config/config.module.ts` — custom ConfigModule wrapper, never imported anywhere. AppModule uses `@nestjs/config` directly.
- `apps/api/src/queue/queue.config.ts` — `createWordEventQueueOptions()` defined but never called. Config inlined in `queue.module.ts`.
- `apps/api/src/queue/queue.constants.ts:4` — `WORD_EVENTS_FAILED` constant defined, never referenced.
- `apps/api/src/households/dto/create-household.dto.ts` — never imported by any controller or service.
- `apps/mobile/src/App.css:7-31` — `.app`, `.app-header` CSS classes defined but never used. Only `skeleton-pulse` is used.
- `apps/mobile/src/App.css` imported twice — once in `App.tsx` and once in `main.tsx`.
- `packages/shared/src/worker/` (3 files: `vad.types.ts`, `whisper.types.ts`, `typed-worker.ts`) — no web workers exist yet. Zero consumers.
- `packages/shared/src/api/` (4 files) — not imported by either app. Mobile defines own types, API uses own DTOs.
- Found by: code-simplicity-reviewer, rabak-nest-reviewer

## Proposed Solutions

### Option 1: Remove all dead code (Recommended)
**Approach:** Delete unused files, remove unused imports and CSS classes.
**Effort:** 30 min  |  **Risk:** Low

### Option 2: Keep worker types for Phase 2
**Approach:** Delete everything except `packages/shared/src/worker/` (needed for Phase 2 audio pipeline).
**Effort:** 20 min  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/src/config/config.module.ts` — delete
- `apps/api/src/queue/queue.config.ts` — delete
- `apps/api/src/queue/queue.constants.ts` — remove unused constant
- `apps/api/src/households/dto/create-household.dto.ts` — delete
- `apps/mobile/src/App.css` — remove dead classes
- `apps/mobile/src/App.tsx` — remove duplicate CSS import

## Acceptance Criteria
- [ ] No unused files remain
- [ ] No unused imports or constants
- [ ] Build passes for all 3 packages

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

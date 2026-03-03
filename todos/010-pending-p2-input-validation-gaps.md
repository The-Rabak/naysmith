---
status: pending
priority: p2
issue_id: "010"
tags: [code-review, security, validation]
dependencies: []
---

# Input Validation Gaps Across Controllers

## Problem Statement
Several input validation issues: (1) Missing `ParseUUIDPipe` on `:id` params in 3 controllers, (2) event ingest doesn't validate deviceId ownership, (3) `UpdateUserDto.settings` accepts unbounded JSON, (4) no explicit global body size limit.

## Findings
- `words.controller.ts:42,54`, `admin.controller.ts:39`, `households.controller.ts:37` — raw `@Param('id')` without `ParseUUIDPipe` (DevicesController does it correctly)
- `events.service.ts:26-28` — validates `wordConfigId` ownership but NOT `deviceId`. User can submit events with another user's device.
- `users/dto/update-user.dto.ts:11-13` — `settings?: Record<string, unknown>` with no size limit. 10MB JSON payloads possible.
- `main.ts` — only `/api/v1/events/ingest` has explicit body limit (1MB). Other endpoints use Express default (100KB, implicit).
- Found by: security-sentinel, rabak-nest-reviewer

## Proposed Solutions

### Option 1: Fix all four (Recommended)
1. Add `ParseUUIDPipe` to all `:id` params
2. Add `devicesService.findAllForUser(userId)` validation in event ingest
3. Add `@IsObject()` + size Transform to UpdateUserDto
4. Add explicit `app.use(express.json({ limit: '100kb' }))` global default

**Effort:** 1 hour  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/src/words/words.controller.ts`
- `apps/api/src/admin/admin.controller.ts`
- `apps/api/src/households/households.controller.ts`
- `apps/api/src/events/events.service.ts`
- `apps/api/src/users/dto/update-user.dto.ts`
- `apps/api/src/main.ts`

## Acceptance Criteria
- [ ] All `:id` params use ParseUUIDPipe
- [ ] Event ingest validates deviceId belongs to user
- [ ] Settings field rejects payloads > 4KB
- [ ] Explicit global body size limit configured
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

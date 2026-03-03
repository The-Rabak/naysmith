---
status: pending
priority: p2
issue_id: "014"
tags: [code-review, performance, database]
dependencies: []
---

# Missing WordConfig Index + Sequential Processing

## Problem Statement
(1) `WordConfig` model has ZERO indexes — every query does a sequential table scan. (2) Analytics scheduler processes users sequentially. (3) Rollup upserts are sequential per word.

## Findings
- `prisma/schema.prisma` — `WordConfig` has no `@@index`. Queries by `userId + deletedAt` scan full table.
- `analytics.scheduler.ts:27-31` — serial `for` loop over all active users
- `rollup.service.ts:18-39` — sequential `upsert` per word group inside each user's rollup
- Hot paths: `findAll(userId)` called on every Words page load AND every event ingest
- Found by: performance-oracle

## Proposed Solutions

### Option 1: Add indexes + parallelize (Recommended)
1. Add `@@index([userId, deletedAt])` to WordConfig
2. Add `@@index([userId, detectedAt])` to WordEvent (covers summary queries)
3. Process users in chunks of 10-20 with `Promise.allSettled`
4. Wrap per-word upserts in `$transaction` for batching

**Effort:** 1 hour  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/prisma/schema.prisma` — add indexes
- `apps/api/src/analytics/analytics.scheduler.ts` — chunk processing
- `apps/api/src/analytics/rollup.service.ts` — batch upserts in $transaction

## Acceptance Criteria
- [ ] WordConfig has `@@index([userId, deletedAt])`
- [ ] WordEvent has `@@index([userId, detectedAt])`
- [ ] Scheduler processes users in parallel batches
- [ ] Prisma migration generated and applied
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

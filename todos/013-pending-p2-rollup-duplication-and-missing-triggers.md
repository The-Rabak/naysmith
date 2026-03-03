---
status: pending
priority: p2
issue_id: "013"
tags: [code-review, performance, simplicity, analytics]
dependencies: []
---

# RollupService Duplication + Missing Cron Triggers

## Problem Statement
Two issues: (1) `computeHourly/Daily/Weekly/Monthly` are 256 lines of 90% duplicated code. (2) Only `computeHourly` is triggered by the scheduler — daily/weekly/monthly rollups are never computed. The `getTrend` and `getWordBreakdown` endpoints query DAILY rollups which are always empty.

## Findings
- `rollup.service.ts` — 4 methods × ~50 lines, nearly identical structure. Differ only in period name and window calculation.
- `analytics.scheduler.ts` — only `@Cron(EVERY_HOUR)` for hourly. No daily/weekly/monthly triggers.
- `analytics.service.ts:31-51` — `getTrend` queries `period: 'DAILY'`, `getWordBreakdown` queries `period: 'DAILY'` — both return empty because daily rollups aren't computed
- Found by: performance-oracle, architecture-strategist, code-simplicity-reviewer

## Proposed Solutions

### Option 1: Deduplicate + add triggers (Recommended)
**Approach:**
1. Extract generic `computeRollup(userId, period, windowStart, windowEnd)` method (~80 lines)
2. Each public method becomes a 3-line wrapper calculating the window
3. Add `@Cron(EVERY_DAY_AT_1AM)` for daily, `@Cron('0 2 * * 1')` for weekly, `@Cron('0 3 1 * *')` for monthly

**Effort:** 2 hours  |  **Risk:** Medium (logic refactor)

### Option 2: Compute on-the-fly, delete rollups entirely
**Approach:** Query raw `wordEvent` table with `groupBy` for all analytics. Delete RollupService, scheduler, and `analytics_rollups` table.
**Pros:** ~400 lines deleted, no cron complexity
**Cons:** Slower queries at scale (>1000 users)
**Effort:** 3 hours  |  **Risk:** Medium

## Technical Details
**Affected files:**
- `apps/api/src/analytics/rollup.service.ts` — deduplicate methods
- `apps/api/src/analytics/analytics.scheduler.ts` — add daily/weekly/monthly crons

## Acceptance Criteria
- [ ] `getTrend` returns non-empty data after rollups run
- [ ] `getWordBreakdown` returns non-empty data
- [ ] No code duplication in rollup methods
- [ ] All cron schedules registered and functional
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

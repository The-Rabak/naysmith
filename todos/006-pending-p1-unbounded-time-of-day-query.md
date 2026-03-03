---
status: pending
priority: p1
issue_id: "006"
tags: [code-review, performance, database]
dependencies: []
---

# getTimeOfDay Loads Unbounded Events Into Memory

## Problem Statement
`AnalyticsService.getTimeOfDay()` fetches ALL word events in a date range into Node.js memory to count by hour. For a 90-day range, this could be 10K-100K+ rows, causing O(n) memory consumption and latency.

## Findings
- `analytics.service.ts:47-56` — `findMany` with no limit, loads all rows
- With 100 users × 500 events/month → 40MB per request for 90-day range
- PostgreSQL can do this aggregation in a single GROUP BY query returning 24 rows max
- Found by: rabak-nest-reviewer, performance-oracle, architecture-strategist

## Proposed Solutions

### Option 1: Raw SQL aggregation (Recommended)
**Approach:** Use `$queryRaw` with `EXTRACT(HOUR FROM detected_at)` GROUP BY.
```typescript
const rows = await this.prisma.$queryRaw<{ hour: number; count: bigint }[]>`
  SELECT EXTRACT(HOUR FROM detected_at)::int AS hour, COUNT(*) AS count
  FROM word_events WHERE user_id = ${userId}::uuid
  AND detected_at >= ${from} AND detected_at <= ${to}
  GROUP BY 1 ORDER BY 1`;
```
**Pros:** O(1) memory (24 rows max), ~100× faster
**Cons:** Raw SQL bypasses Prisma type safety
**Effort:** 15 min  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/src/analytics/analytics.service.ts` — `getTimeOfDay` method

## Acceptance Criteria
- [ ] getTimeOfDay returns 24 hourly buckets
- [ ] Does NOT load raw events into memory
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

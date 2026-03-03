---
status: pending
priority: p1
issue_id: "005"
tags: [code-review, correctness, typescript, mobile]
dependencies: []
---

# Dashboard AnalyticsSummary Type Mismatch — Renders Empty

## Problem Statement
The mobile Dashboard expects `{ today, yesterday, weeklyAvg, trend[] }` but the API returns `{ todayCount, yesterdayCount, weeklyAverage, trend: number }`. **The dashboard page renders empty/broken because field names don't match.**

## Findings
- `Dashboard.tsx:11-16` — local `AnalyticsSummary` interface: `today`, `yesterday`, `weeklyAvg`, `trend[]`
- `analytics.service.ts:7-19` — returns `{ todayCount, yesterdayCount, weeklyAverage, trend }`
- `packages/shared/src/api/analytics.dto.ts` — defines `AnalyticsSummaryResponse` with yet another shape
- 3 divergent type definitions across the monorepo for the same data
- Mobile app does NOT import from `@naysmith/shared` at all
- Found by: rabak-typescript-reviewer

## Proposed Solutions

### Option 1: Align all to shared type (Recommended)
**Approach:** Use `AnalyticsSummaryResponse` from `@naysmith/shared` as single source of truth. Update API service to conform, update mobile to import it.
**Pros:** One type definition, enforced contract
**Cons:** Requires wiring mobile to shared package
**Effort:** 1 hour  |  **Risk:** Low

### Option 2: Quick fix — update Dashboard field names
**Approach:** Change `Dashboard.tsx` to use `todayCount`, `yesterdayCount`, `weeklyAverage` matching the API.
**Pros:** Quick, no cross-package changes
**Cons:** Doesn't fix root cause (type divergence), leaves shared package unused
**Effort:** 15 min  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/mobile/src/pages/dashboard/Dashboard.tsx` — fix interface fields
- `packages/shared/src/api/analytics.dto.ts` — source of truth
- `apps/api/src/analytics/analytics.service.ts` — verify response matches shared type

## Acceptance Criteria
- [ ] Dashboard renders correct today count, yesterday count, weekly average
- [ ] TrendSparkline renders (or receives correct data type)
- [ ] Single `AnalyticsSummary` type used across monorepo
- [ ] Build passes for all 3 packages

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

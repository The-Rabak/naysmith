---
status: pending
priority: p2
issue_id: "012"
tags: [code-review, architecture, typescript, monorepo]
dependencies: []
---

# Shared Package Unused — Mobile Types Drift

## Problem Statement
`@naysmith/shared` exports 19+ interfaces but the mobile app imports ZERO of them, redeclaring all types locally. Types are already diverging (e.g., `User.role: string` vs `UserRole` enum, `Dashboard.AnalyticsSummary` vs API's actual response shape).

## Findings
- `packages/shared/src/` — 14 files with domain types, API DTOs, worker types
- API imports shared exactly ONCE (`word-event.processor.ts:6` — `WordEventPayload`)
- Mobile defines local types in `auth.types.ts`, `user.service.ts`, `words.service.ts`
- Field names diverge: `today` vs `todayCount`, `weeklyAvg` vs `weeklyAverage`
- `role` typed as `string` in mobile vs `UserRole` enum in shared
- Found by: rabak-typescript-reviewer, architecture-strategist, code-simplicity-reviewer

## Proposed Solutions

### Option 1: Wire mobile to shared package (Recommended)
**Approach:** Add `@naysmith/shared` to mobile's package.json, replace all local type definitions with imports from shared.
**Pros:** Single source of truth, catches drift at compile time
**Cons:** Requires mobile to depend on shared package build
**Effort:** 2 hours  |  **Risk:** Low

### Option 2: Delete shared package until actually needed
**Approach:** Move `WordEventPayload` into API's own types, delete the package.
**Pros:** Removes dead code
**Cons:** Loses the infrastructure for when sharing is actually needed
**Effort:** 1 hour  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/mobile/package.json` — add `@naysmith/shared` dependency
- `apps/mobile/src/types/auth.types.ts` — replace with imports
- `apps/mobile/src/services/*.ts` — replace local types
- `apps/mobile/src/pages/**/*.tsx` — replace local interfaces

## Acceptance Criteria
- [ ] Mobile imports types from `@naysmith/shared`
- [ ] No duplicate type definitions in mobile
- [ ] All 3 packages build successfully
- [ ] Type changes in shared cause compile errors in consumers

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

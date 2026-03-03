---
status: pending
priority: p2
issue_id: "015"
tags: [code-review, simplicity, mobile]
dependencies: []
---

# API_BASE Duplication + Missing Analytics Service Layer

## Problem Statement
`const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'` is copy-pasted in 5 files. Additionally, Dashboard and Analytics pages make inline `apiFetch` calls with no service layer (unlike words/users which have dedicated services).

## Findings
- API_BASE duplicated in: `auth.service.ts`, `user.service.ts`, `words.service.ts`, `Dashboard.tsx`, `Analytics.tsx`
- Dashboard and Analytics call `apiFetch` directly with inline URL construction
- `words.service.ts` and `user.service.ts` exist as proper service layers — analytics doesn't
- Found by: code-simplicity-reviewer, rabak-typescript-reviewer

## Proposed Solutions

### Option 1: Extract config + create analytics service (Recommended)
1. Create `src/config.ts` exporting `API_BASE`
2. Create `services/analytics.service.ts` matching existing pattern
3. Update all 5 files to import from config

**Effort:** 1 hour  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/mobile/src/config.ts` — new file
- `apps/mobile/src/services/analytics.service.ts` — new file
- 5 existing files — update API_BASE imports

## Acceptance Criteria
- [ ] Single `API_BASE` definition
- [ ] `analytics.service.ts` exists with summary/trend/words/timeOfDay methods
- [ ] No duplicate API_BASE strings in codebase
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

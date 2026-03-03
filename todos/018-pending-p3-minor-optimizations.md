---
status: pending
priority: p3
issue_id: "018"
tags: [code-review, performance, typescript, mobile]
dependencies: []
---

# Minor Optimizations and Mobile Strictness

## Problem Statement
Collection of minor improvements: OAuth2Client recreated per request, redundant DB query in token generation, QueryClient has no global defaults, mobile overrides `exactOptionalPropertyTypes`, login/register have 200 lines of duplicated styles.

## Findings
- `auth.service.ts:91` — `new OAuth2Client(clientId)` on every Google login instead of once in constructor
- `auth.service.ts:153` — `generateTokenPair` fetches user from DB when caller already has id/email/role (needs `name`)
- `mobile/main.tsx:7` — `new QueryClient()` with zero defaults. Default staleTime=0 causes refetch on every mount. Missing `refetchOnWindowFocus: false` (Android WebView fires this aggressively).
- `mobile/tsconfig.json:11` — `exactOptionalPropertyTypes: false` overrides monorepo strictness
- `pages/auth/Login.tsx` + `Register.tsx` — ~200 lines duplicated styles, identical `validateEmail` function
- `components/*.tsx` — variable name `S` for styles is cryptic (should be `styles`)
- `apiFetch` doesn't throw on non-OK — every caller repeats `if (!res.ok) throw`
- Found by: rabak-typescript-reviewer, performance-oracle, code-simplicity-reviewer

## Proposed Solutions

### Option 1: Address all incrementally (Recommended)
1. Memoize OAuth2Client in AuthService constructor
2. Pass `name` to generateTokenPair to avoid extra DB query
3. Add QueryClient defaults: `staleTime: 30_000, refetchOnWindowFocus: false`
4. Remove `exactOptionalPropertyTypes: false` override, fix resulting errors
5. Extract shared auth styles + validateEmail utility
6. Make apiFetch throw on non-OK by default

**Effort:** 2-3 hours  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/src/auth/auth.service.ts` — memoize client, pass name
- `apps/mobile/src/main.tsx` — QueryClient defaults
- `apps/mobile/tsconfig.json` — remove override
- `apps/mobile/src/pages/auth/` — extract shared styles
- `apps/mobile/src/services/auth.service.ts` — apiFetch throw on error

## Acceptance Criteria
- [ ] OAuth2Client created once per service instance
- [ ] generateTokenPair makes zero extra DB queries
- [ ] QueryClient has staleTime and refetchOnWindowFocus defaults
- [ ] Mobile tsconfig matches monorepo strictness
- [ ] No duplicated auth page styles
- [ ] Build passes for all packages

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

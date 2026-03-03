---
status: pending
priority: p2
issue_id: "011"
tags: [code-review, mobile, auth, concurrency]
dependencies: []
---

# Mobile Token Refresh Race Condition

## Problem Statement
When multiple API calls receive 401 simultaneously, each triggers `tryRefreshToken()` independently. The first succeeds and rotates the refresh token. The second uses the now-revoked token, triggers family-based revocation, and logs the user out unexpectedly.

## Findings
- `mobile/services/auth.service.ts:72-97` — `apiFetch` retries on 401 without deduplication
- Analytics page fires 4 concurrent queries — high probability of parallel 401s on token expiry
- Server-side refresh token rotation (correct security pattern) makes this race condition inevitable without client-side coordination
- Found by: architecture-strategist

## Proposed Solutions

### Option 1: Refresh mutex (Recommended)
**Approach:** Deduplicate concurrent refresh attempts with a shared promise.
```typescript
let refreshPromise: Promise<boolean> | null = null;
async function refreshWithMutex(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = tryRefreshToken().finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}
```
**Effort:** 30 min  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/mobile/src/services/auth.service.ts` — `apiFetch` function

## Acceptance Criteria
- [ ] Concurrent 401s trigger only ONE refresh request
- [ ] All waiting requests retry with the new access token
- [ ] If refresh fails, all waiting requests fail gracefully
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

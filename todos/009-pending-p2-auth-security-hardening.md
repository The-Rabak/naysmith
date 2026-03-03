---
status: pending
priority: p2
issue_id: "009"
tags: [code-review, security, auth]
dependencies: []
---

# Auth Security Hardening

## Problem Statement
Three related auth security gaps: (1) OAuth auto-links Google to existing email accounts without verification, (2) `/auth/refresh` and `/auth/logout` accept raw body strings without DTO validation, (3) household invite codes have only 32 bits of entropy and never expire.

## Findings
- `auth.service.ts:112-116` — auto-links OAuth to existing user without email verification. Attacker can pre-register victim's email, then victim's Google OAuth links to attacker's account.
- `auth.controller.ts:49,57` — `@Body('refreshToken')` extracts raw string, bypasses ValidationPipe. No `@Throttle()` on refresh endpoint.
- `households.service.ts:46` — `randomBytes(4).toString('hex')` = 8 hex chars = 32 bits. No expiry. Combined with missing rate limiting (P1-002), invite codes are brute-forceable.
- Found by: security-sentinel, rabak-nest-reviewer

## Proposed Solutions

### Option 1: Address all three (Recommended)
**Approach:**
1. OAuth: Refuse auto-link for unverified accounts; require user to explicitly link from profile settings
2. Refresh/Logout: Create `RefreshTokenDto` with `@IsString() @IsNotEmpty()`. Add `@Throttle()`.
3. Invite: Use `randomBytes(8)` (16 hex chars), add `inviteCodeExpiresAt` field with 24h default, check expiry in `joinHousehold()`

**Effort:** 2-3 hours  |  **Risk:** Medium (OAuth change affects user flow)

## Technical Details
**Affected files:**
- `apps/api/src/auth/auth.service.ts` — OAuth linking logic
- `apps/api/src/auth/auth.controller.ts` — refresh/logout endpoints
- `apps/api/src/auth/dto/` — new `refresh-token.dto.ts`
- `apps/api/src/households/households.service.ts` — invite code generation + validation
- `apps/api/prisma/schema.prisma` — add `inviteCodeExpiresAt DateTime?` to Household

## Acceptance Criteria
- [ ] OAuth does NOT auto-link to existing unverified accounts
- [ ] `/auth/refresh` and `/auth/logout` use proper DTO with validation
- [ ] `/auth/refresh` has rate limiting
- [ ] Invite codes are 16+ hex characters
- [ ] Invite codes expire after 24 hours
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

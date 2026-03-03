---
status: pending
priority: p1
issue_id: "004"
tags: [code-review, security, authorization]
dependencies: []
---

# AdminGuard Returns True When @Roles() Missing — Silent Open Door

## Problem Statement
`AdminGuard.canActivate()` returns `true` when no `@Roles()` decorator is present on a handler. If a developer adds an admin endpoint and forgets `@Roles('ADMIN')`, the guard passes for ALL authenticated users.

## Findings
- `admin/guards/admin.guard.ts:15` — `if (!requiredRoles?.length) return true;`
- The guard should fail-closed: deny access when roles are not explicitly configured
- Found by: rabak-nest-reviewer

## Proposed Solutions

### Option 1: Fail-closed (Recommended)
**Approach:** Throw `ForbiddenException` when `@Roles()` is missing.
```typescript
if (!requiredRoles?.length) throw new ForbiddenException('No roles configured — access denied by default');
```
**Pros:** Fail-secure, prevents accidental exposure
**Cons:** Requires all admin endpoints to explicitly declare roles
**Effort:** 10 min  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/src/admin/guards/admin.guard.ts`

## Acceptance Criteria
- [ ] Guard throws ForbiddenException when no @Roles() decorator found
- [ ] All admin endpoints have explicit @Roles('ADMIN')
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

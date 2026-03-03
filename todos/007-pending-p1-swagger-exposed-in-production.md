---
status: pending
priority: p1
issue_id: "007"
tags: [code-review, security, api]
dependencies: []
---

# Swagger API Docs Exposed in All Environments

## Problem Statement
Swagger docs at `/api/docs` are built and served unconditionally — including in production. For a public repo, this exposes the entire API surface, schemas, auth flows, and DTO constraints to attackers.

## Findings
- `main.ts:45-53` — no environment check before SwaggerModule.setup
- Exposes all endpoints, DTO schemas, validation rules, enum values
- Found by: rabak-nest-reviewer, security-sentinel

## Proposed Solutions

### Option 1: Conditionally enable (Recommended)
**Approach:** Wrap Swagger setup in `NODE_ENV !== 'production'` check.
**Effort:** 5 min  |  **Risk:** Low

## Technical Details
**Affected files:**
- `apps/api/src/main.ts`

## Acceptance Criteria
- [ ] Swagger NOT accessible when NODE_ENV=production
- [ ] Swagger accessible in development/staging
- [ ] Build passes

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)

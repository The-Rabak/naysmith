---
review_agents:
  - rabak-nest-reviewer
  - rabak-typescript-reviewer
  - security-sentinel
  - performance-oracle
  - architecture-strategist
  - code-simplicity-reviewer
---

## Review Context

Naysmith is a privacy-first parenting word-tracker app.

**Stack:** NestJS 11 + Prisma + BullMQ + Redis (API), React 19 + Capacitor 8 + TanStack Query (mobile), npm workspaces + Turborepo (monorepo).

**Privacy hard constraints (never violate):**
- Server never receives voice audio or transcript context — only `{id, wordConfigId, deviceId, confidence, detectedAt}`
- Voice embeddings (ECAPA-TDNN) must stay on-device only — server stores enrollment metadata only
- AdminModule must never query `word_events`, `word_configs`, or `analytics_rollups` tables

**Public repo — security is critical:** No secrets in code, all env vars via `.env` (gitignored), `.env.example` committed.

**Key architectural patterns:**
- Global `JwtAuthGuard` via `APP_GUARD` — all routes protected by default; use `@Public()` to opt out
- `PrismaModule` is `@Global()` — inject `PrismaService` directly without importing module
- `@CurrentUser()` decorator extracts `JwtPayload` from request
- `exactOptionalPropertyTypes: true` — optional Prisma fields need `?? null`
- Soft-delete on `WordConfig` via `deletedAt` — never hard-delete
- `WordEvent.id` is client-generated UUIDv7 — idempotent ingest

**Known deviations from plan (not bugs):**
- PostgreSQL RLS deferred — app-layer `userId` scoping used
- Recharts replaced by plain SVG/CSS charts (bundle size)
- Default word seed not implemented — users add manually
- Battery mode selector deferred to Phase 10
- Admin React UI deferred — use Prisma Studio

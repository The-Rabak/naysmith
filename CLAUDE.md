# Naysmith — Project Conventions

## Overview
Naysmith is a privacy-first parenting word tracker. Parents track words like "no" spoken to toddlers, with on-device audio processing and server-side analytics.

## Monorepo Structure
- `apps/api/` — NestJS 11+ backend (PostgreSQL, Redis, BullMQ)
- `apps/mobile/` — React 19 + Vite + Capacitor 8 mobile app (Android)
- `packages/shared/` — Shared TypeScript types (domain, API DTOs, worker contracts)

## Technology Stack
- **Backend**: NestJS 11+, Prisma ORM, PostgreSQL 15+, Redis 7+ (BullMQ)
- **Frontend**: React 19, Vite, Capacitor 8, Tailwind CSS 4, Recharts, TanStack Query
- **Audio ML**: Whisper tiny.en Q5_1, Silero VAD, ECAPA-TDNN (all WASM, on-device)
- **Auth**: Email/password + Google OAuth, JWT (15min access / 30-day refresh)
- **Hosting**: Railway (MVP) → Render (production)

## TypeScript Conventions
- **Strict mode throughout**: `strict: true`, `noUncheckedIndexedAccess: true`
- **Naming**: camelCase variables/functions, PascalCase classes/types/interfaces
- **Enums**: Use `as const` objects — NOT TypeScript `enum` keyword
  ```typescript
  export const UserStatus = { ACTIVE: 'ACTIVE', SUSPENDED: 'SUSPENDED', PENDING_DELETION: 'PENDING_DELETION' } as const;
  export type UserStatus = typeof UserStatus[keyof typeof UserStatus];
  ```
- **IDs**: UUIDv7 for client-generated event IDs, PostgreSQL `gen_random_uuid()` for server-generated IDs
- **No Prisma type leaks**: Prisma types stay in `apps/api`. Shared interfaces live in `packages/shared`.

## Shared Package Structure (`packages/shared/src/`)
- `domain/` — Pure domain types (User, WordEvent, Household, etc.) — no framework coupling
- `api/` — Request/response DTOs (`CreateWordRequest`, `AnalyticsSummaryResponse`)
- `worker/` — Web Worker message contracts (`VadMessage`, `WhisperResult`, `TypedWorker<TIn, TOut>`)

## NestJS Conventions
- Feature modules in `apps/api/src/`: `auth/`, `events/`, `analytics/`, `admin/`, `devices/`, `words/`, `users/`, `households/`, `prisma/`, `queue/`
- `@Public()` decorator (via `SetMetadata`) marks unauthenticated routes — **always add to health check, auth endpoints**
- `PrismaModule` is `@Global()` — import once in `AppModule`
- Global `JwtAuthGuard` applied via `APP_GUARD` provider
- Global exception filter maps Prisma errors: `P2002` → 409, `P2025` → 404, `P2003` → 400
- All routes prefixed `/api/v1/...` via `VersioningModule` with `VersioningType.URI`
- `ConfigModule.forRoot({ validationSchema })` — fail fast on missing env vars

## API Design
- All routes under `/api/v1/...`
- Versioning via URI: `/api/v1/auth/login`, `/api/v1/events/ingest`
- Rate limiting on auth endpoints (5 requests/min), event ingest (1000 events/min per user)
- Batch event ingest: `POST /api/v1/events/ingest` accepts array, max 100 events per request
- Response format: `{ data, meta }` wrapper for lists; flat object for single resources

## Privacy Rules (CRITICAL)
- **Audio NEVER leaves the device** — server never receives raw audio
- **No transcriptContext** — server never receives surrounding word context
- **Voice embeddings stay on-device** — server stores only enrollment status metadata
- WordEvent server payload: `{ id, wordConfigId, deviceId, confidence, detectedAt }` — nothing else

## Android / WASM Constraints
- Android WebView does NOT support `SharedArrayBuffer` — all WASM must be single-threaded
- Audio pipeline uses `postMessage` with `Transferable` ArrayBuffers (NOT shared ring buffers)
- Two Web Workers: VAD+SpeakerID (always running), Whisper (lazy-loaded)
- Optimal audio chunk: 4096 samples (256ms) at 16kHz mono

## Secrets & Security
- Never commit secrets — use `.env` files (git-ignored), provide `.env.example`
- Helmet middleware on all NestJS routes
- CORS: `capacitor://localhost`, `http://localhost`, `http://localhost:5173` (dev)
- Input validation via `class-validator` on all DTOs
- SQL injection prevention via Prisma (parameterized queries)

## Testing
- Backend: Jest (`cd apps/api && npm run test`)
- Frontend: Vitest (`cd apps/mobile && npm run test`)
- Shared: `cd packages/shared && npm run test`

## Commit Messages
Follow Conventional Commits: `feat(scope): description`, `fix(scope): description`, `chore(scope): description`

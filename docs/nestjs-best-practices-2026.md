# NestJS Event-Driven Backend — Best Practices Research (2026)

> **Research date:** July 2026
> **Scope:** Production-ready patterns for an event-driven NestJS backend with BullMQ, PostgreSQL, OAuth, offline-first mobile clients, and privacy-first admin design.
> **Sources:** Official NestJS/BullMQ docs, community guides, PostgreSQL docs, hosting platform comparisons, and offline-first architecture research.

---

## Table of Contents

1. [Event-Driven Architecture with BullMQ](#1-event-driven-architecture-with-bullmq)
2. [NestJS + PostgreSQL: ORM Selection](#2-nestjs--postgresql-orm-selection)
3. [Authentication: OAuth + JWT Refresh Tokens](#3-authentication-oauth--jwt-refresh-tokens)
4. [Privacy-First Admin Dashboard](#4-privacy-first-admin-dashboard)
5. [Hosting Comparison](#5-hosting-comparison)
6. [Offline Event Queuing (Capacitor)](#6-offline-event-queuing-capacitor)
7. [Data Model Design](#7-data-model-design)

---

## 1. Event-Driven Architecture with BullMQ

### 1.1 Recommended Folder Structure

```
src/
├── app.module.ts
├── config/
│   ├── bull.config.ts          # BullMQ connection & default job options
│   └── redis.config.ts
├── modules/
│   ├── events/
│   │   ├── events.module.ts
│   │   ├── events.controller.ts    # POST /events/ingest (from mobile)
│   │   ├── events.service.ts       # Validates & enqueues events
│   │   └── dto/
│   │       └── ingest-event.dto.ts
│   ├── queue/
│   │   ├── queue.module.ts
│   │   ├── processors/
│   │   │   ├── word-event.processor.ts
│   │   │   └── analytics-rollup.processor.ts
│   │   └── queue.constants.ts      # Queue names, job options
│   ├── analytics/
│   │   ├── analytics.module.ts
│   │   ├── analytics.service.ts
│   │   └── analytics.controller.ts
│   └── ...
└── main.ts
```

### 1.2 WorkerHost Pattern (Recommended)

Use NestJS's `WorkerHost` base class with the `@Processor()` decorator for robust, type-safe job processing:

```typescript
import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';

@Processor('word-events', {
  concurrency: 5,
  limiter: { max: 100, duration: 1000 }, // Rate limit: 100 jobs/sec
})
export class WordEventProcessor extends WorkerHost {
  private readonly logger = new Logger(WordEventProcessor.name);

  async process(job: Job<WordEventPayload>): Promise<void> {
    const { householdId, deviceId, word, detectedAt, confidence } = job.data;

    // 1. Validate & enrich the event
    // 2. Store in word_events table
    // 3. Update analytics cache (increment counters)

    await this.wordEventService.processAndStore(job.data);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.debug(`Job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Job ${job.id} failed: ${error.message}`, error.stack);
  }
}
```

### 1.3 Event Ingestion Pipeline

```
Mobile Device → POST /events/ingest (batch) → Validate DTO
  → BullMQ Queue (word-events) → WordEventProcessor
    → PostgreSQL (word_events table)
    → Update analytics_cache (periodic rollup via scheduled job)
```

**Key design decisions:**

| Decision | Recommendation | Why |
|----------|---------------|-----|
| Batch vs single ingest | **Batch** (array of events per request) | Reduces HTTP overhead from mobile sync |
| Queue per event type | **Single queue** with job names | Simplicity for <10 event types |
| Retry strategy | Exponential backoff, 4 attempts | `{ attempts: 4, backoff: { type: 'exponential', delay: 3000 } }` |
| Dead Letter Queue | **Yes — mandatory** | Prevents lost events; allows later investigation |
| Job cleanup | `removeOnComplete: 100, removeOnFail: 500` | Prevents Redis memory bloat |

### 1.4 Dead Letter Queue Setup

```typescript
// queue.constants.ts
export const WORD_EVENTS_QUEUE = 'word-events';
export const WORD_EVENTS_DLQ = 'word-events-dlq';

export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 4,
  backoff: { type: 'exponential', delay: 3000 },
  removeOnComplete: 100,
  removeOnFail: 500,
};
```

In the processor, after max retries are exhausted, BullMQ moves the job to the failed set. Add a separate processor that periodically scans failed jobs and moves them to the DLQ for admin investigation.

### 1.5 Monitoring with Bull Board

```typescript
import { BullBoardModule } from '@bull-board/nestjs';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';

@Module({
  imports: [
    BullBoardModule.forFeature({
      name: WORD_EVENTS_QUEUE,
      adapter: BullMQAdapter,
    }),
  ],
})
export class QueueModule {}
```

### 1.6 Production Checklist

- [ ] Idempotent job processing (use client-generated event UUIDs)
- [ ] Graceful shutdown: drain in-flight jobs on SIGTERM
- [ ] Health check endpoint for Redis connectivity
- [ ] Structured logging (Winston/Pino) with job correlation IDs
- [ ] Metrics: queue depth, processing latency, failure rate
- [ ] Separate worker processes for horizontal scaling

---

## 2. NestJS + PostgreSQL: ORM Selection

### 2.1 ORM Comparison (2026)

| Feature | TypeORM | Prisma | MikroORM | Drizzle |
|---------|---------|--------|----------|---------|
| **Type Safety** | Partial | ⭐ Best | ⭐ Best | ⭐ Best |
| **Performance** | Slowest | Medium-Fast | Fast | ⭐ Fastest |
| **Migrations** | Buggy/fragile | Reliable CLI | Good | Good |
| **NestJS Integration** | Native (`@nestjs/typeorm`) | Good (`@nestjs/prisma` community) | Good (`@mikro-orm/nestjs`) | Manual |
| **Learning Curve** | Easy (OOP devs) | Easy | Medium | Medium |
| **Ecosystem** | Mature | Large & growing | Smaller | Growing fast |
| **Best For** | Legacy migration | Most new projects | Advanced TS teams | Performance-critical |

### 2.2 Recommendation: **Prisma** for this project

**Why Prisma wins for a word-detection event app:**

1. **Schema-first design** — `.prisma` file is the single source of truth for Users, Households, Devices, WordEvents, etc.
2. **Generated TypeScript client** — full autocomplete for event queries, aggregations, relations
3. **Reliable migrations** — critical for evolving a data model with analytics tables
4. **Prisma Studio** — visual data browser useful during development
5. **Growing ecosystem** — first-class support for PostgreSQL features like `JSONB`, enums, composite indexes

**When to consider alternatives:**
- **Drizzle ORM** if you need maximum query performance and prefer SQL-first style
- **MikroORM** if you need Unit of Work pattern for complex batch writes
- **TypeORM** only if migrating an existing TypeORM codebase

### 2.3 Time-Series Schema for Word Events

PostgreSQL supports excellent time-series patterns natively. For word detection events:

```sql
-- Use RANGE partitioning by month for the high-volume events table
CREATE TABLE word_events (
    id          UUID DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id),
    device_id   UUID NOT NULL REFERENCES devices(id),
    word_config_id UUID NOT NULL REFERENCES word_configs(id),
    detected_at TIMESTAMPTZ NOT NULL,
    confidence  REAL NOT NULL CHECK (confidence BETWEEN 0 AND 1),
    metadata    JSONB DEFAULT '{}',
    synced_at   TIMESTAMPTZ DEFAULT now(),

    PRIMARY KEY (detected_at, id)
) PARTITION BY RANGE (detected_at);

-- Create monthly partitions (automate with pg_partman or a migration script)
CREATE TABLE word_events_2026_01 PARTITION OF word_events
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE word_events_2026_02 PARTITION OF word_events
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
-- ... etc

-- Essential indexes on each partition
CREATE INDEX idx_word_events_household_time
    ON word_events (household_id, detected_at DESC);
CREATE INDEX idx_word_events_device_time
    ON word_events (device_id, detected_at DESC);
CREATE INDEX idx_word_events_word_config
    ON word_events (word_config_id, detected_at DESC);
```

### 2.4 Analytics Aggregation Strategy

**Two-tier approach:**

```sql
-- Tier 1: Materialized view refreshed hourly (or use TimescaleDB continuous aggregates)
CREATE MATERIALIZED VIEW analytics_hourly AS
SELECT
    household_id,
    word_config_id,
    date_trunc('hour', detected_at) AS hour,
    COUNT(*) AS detection_count,
    AVG(confidence) AS avg_confidence,
    MIN(confidence) AS min_confidence,
    MAX(confidence) AS max_confidence
FROM word_events
GROUP BY household_id, word_config_id, date_trunc('hour', detected_at);

CREATE UNIQUE INDEX idx_analytics_hourly_pk
    ON analytics_hourly (household_id, word_config_id, hour);

-- Tier 2: Daily rollups for dashboard queries
CREATE MATERIALIZED VIEW analytics_daily AS
SELECT
    household_id,
    word_config_id,
    date_trunc('day', hour) AS day,
    SUM(detection_count) AS detection_count,
    AVG(avg_confidence) AS avg_confidence
FROM analytics_hourly
GROUP BY household_id, word_config_id, date_trunc('day', hour);
```

**Retention policy:** Drop partitions older than N months (configurable per household plan). Dropping a partition is near-instant vs. `DELETE` which triggers expensive vacuum operations.

### 2.5 Prisma Schema for the Data Model

```prisma
// schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id            String    @id @default(uuid())
  email         String    @unique
  passwordHash  String?   // null for OAuth-only users
  name          String
  role          UserRole  @default(MEMBER)
  authProvider  AuthProvider @default(EMAIL)
  authProviderId String?
  householdId   String
  household     Household @relation(fields: [householdId], references: [id])
  devices       Device[]
  refreshTokens RefreshToken[]
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  @@index([householdId])
  @@index([email])
}

model Household {
  id          String       @id @default(uuid())
  name        String
  members     User[]
  devices     Device[]
  wordConfigs WordConfig[]
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
}

model Device {
  id          String    @id @default(uuid())
  name        String
  platform    String    // 'ios' | 'android'
  pushToken   String?
  userId      String
  user        User      @relation(fields: [userId], references: [id])
  householdId String
  household   Household @relation(fields: [householdId], references: [id])
  lastSeenAt  DateTime?
  createdAt   DateTime  @default(now())

  @@index([householdId])
  @@index([userId])
}

model WordConfig {
  id          String    @id @default(uuid())
  word        String
  language    String    @default("en")
  isActive    Boolean   @default(true)
  householdId String
  household   Household @relation(fields: [householdId], references: [id])
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@unique([householdId, word, language])
  @@index([householdId])
}

// Note: word_events table is partitioned — managed via raw SQL migrations,
// not Prisma's standard model. Use prisma.$queryRaw for inserts/queries.

model RefreshToken {
  id          String   @id @default(uuid())
  tokenHash   String   @unique
  userId      String
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  deviceId    String?
  expiresAt   DateTime
  createdAt   DateTime @default(now())

  @@index([userId])
  @@index([expiresAt])
}

enum UserRole {
  OWNER
  MEMBER
  ADMIN  // system admin — separate from household roles
}

enum AuthProvider {
  EMAIL
  GOOGLE
  APPLE
}
```

---

## 3. Authentication: OAuth + JWT Refresh Tokens

### 3.1 Architecture Overview

```
┌──────────────────────────────────────────────────┐
│                  Mobile App                       │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐  │
│  │ Google    │  │ Apple    │  │ Email/Password│  │
│  │ Sign-In   │  │ Sign-In  │  │ Login         │  │
│  └─────┬─────┘  └─────┬────┘  └──────┬────────┘  │
│        │              │              │            │
│        └──────────────┼──────────────┘            │
│                       │                           │
│              POST /auth/login                     │
│              { provider, token/credentials }      │
└───────────────────────┼───────────────────────────┘
                        │
┌───────────────────────▼───────────────────────────┐
│              NestJS Auth Module                    │
│  ┌─────────────────────────────────────────────┐  │
│  │ AuthController                              │  │
│  │  POST /auth/login     → unified login       │  │
│  │  POST /auth/refresh   → token refresh       │  │
│  │  POST /auth/logout    → revoke refresh      │  │
│  │  POST /auth/register  → email/password      │  │
│  └─────────────────────────────────────────────┘  │
│  ┌─────────────────────────────────────────────┐  │
│  │ AuthService                                 │  │
│  │  • Verify Google ID token (googleapis)      │  │
│  │  • Verify Apple ID token (apple-signin)     │  │
│  │  • Verify email/password (bcrypt)           │  │
│  │  • Issue JWT access + refresh token pair    │  │
│  │  • Rotate refresh tokens on each use        │  │
│  └─────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────┘
```

### 3.2 Library Stack

| Purpose | Library | Notes |
|---------|---------|-------|
| JWT creation/verification | `@nestjs/jwt` + `jsonwebtoken` | Built-in NestJS integration |
| Password hashing | `bcrypt` or `argon2` | Argon2 is more modern; bcrypt is battle-tested |
| Google token verification | `google-auth-library` | Verify ID tokens server-side (don't use Passport for mobile) |
| Apple token verification | `apple-signin-auth` | Verify Apple identity tokens server-side |
| Guards | `@nestjs/passport` + custom `JwtAuthGuard` | For protecting routes |
| Rate limiting | `@nestjs/throttler` | Protect auth endpoints from brute force |

> **Important note for mobile apps:** Don't use Passport.js OAuth strategies (designed for web redirects). Instead, the mobile app handles the OAuth flow natively (Google Sign-In SDK, Apple Sign-In) and sends the **ID token** to your NestJS backend for server-side verification.

### 3.3 JWT + Refresh Token Pattern

```typescript
// auth.service.ts
@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  async login(provider: AuthProvider, credentials: LoginDto) {
    // 1. Verify identity based on provider
    const identity = await this.verifyIdentity(provider, credentials);

    // 2. Find or create user
    const user = await this.findOrCreateUser(identity);

    // 3. Generate token pair
    return this.generateTokenPair(user);
  }

  async refreshTokens(oldRefreshToken: string) {
    // 1. Hash the incoming token and look it up
    const tokenHash = this.hashToken(oldRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.expiresAt < new Date()) {
      // SECURITY: If token not found, it may have been reused (stolen).
      // Invalidate ALL refresh tokens for this user (token family rotation).
      if (stored) {
        await this.prisma.refreshToken.deleteMany({
          where: { userId: stored.userId },
        });
      }
      throw new UnauthorizedException('Invalid refresh token');
    }

    // 2. Delete old token (one-time use)
    await this.prisma.refreshToken.delete({ where: { id: stored.id } });

    // 3. Issue new pair
    return this.generateTokenPair(stored.user);
  }

  private async generateTokenPair(user: User) {
    // Access token: short-lived (15 minutes)
    const accessToken = this.jwtService.sign(
      {
        sub: user.id,
        householdId: user.householdId,
        role: user.role,
      },
      { expiresIn: '15m' },
    );

    // Refresh token: longer-lived (30 days), stored hashed in DB
    const refreshToken = randomBytes(64).toString('hex');
    const tokenHash = this.hashToken(refreshToken);

    await this.prisma.refreshToken.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
```

### 3.4 Token Lifetimes

| Token | Lifetime | Storage | Rotation |
|-------|----------|---------|----------|
| Access (JWT) | **15 minutes** | Mobile memory only | Not rotated — re-issued on refresh |
| Refresh | **30 days** | Mobile secure storage (Keychain/Keystore) | **Rotated on every use** |

### 3.5 Security Checklist

- [ ] Hash refresh tokens with SHA-256 before storing in DB
- [ ] Implement token family rotation (detect reuse → invalidate all tokens)
- [ ] Rate-limit `/auth/login` and `/auth/refresh` endpoints
- [ ] Validate Google/Apple tokens server-side (never trust client claims)
- [ ] Include `householdId` in JWT claims for fast authorization
- [ ] Log all auth events (login, refresh, logout, failed attempts)
- [ ] Use Argon2 or bcrypt for password hashing (cost factor ≥ 12)

---

## 4. Privacy-First Admin Dashboard

### 4.1 Core Principle: Structural Data Separation

The admin role is fundamentally different from household users. Admins manage the **system** (users, households, server health), but must **never** see user activity data (word events, analytics, detection patterns).

This is enforced at multiple layers:

```
┌────────────────────────────────────────────────────────┐
│                   ADMIN CAN ACCESS                      │
│  • User accounts (CRUD)                                │
│  • Household management (create, archive, list)        │
│  • Device inventory (count, status — NOT activity)     │
│  • Server costs / infrastructure metrics               │
│  • System health (queue depth, error rates)            │
│  • Audit logs (admin actions only)                     │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│                  ADMIN CANNOT ACCESS                    │
│  ✗ word_events table (any row)                         │
│  ✗ analytics_hourly / analytics_daily views            │
│  ✗ WordConfig details (which words families track)     │
│  ✗ Detection patterns or frequency data                │
│  ✗ Any data scoped to a household's activity           │
└────────────────────────────────────────────────────────┘
```

### 4.2 Implementation: Multi-Layer Enforcement

#### Layer 1: CASL Ability Factory (Application Level)

```typescript
// casl-ability.factory.ts
import { AbilityBuilder, PureAbility } from '@casl/ability';

type Actions = 'manage' | 'create' | 'read' | 'update' | 'delete';
type Subjects =
  | 'User' | 'Household' | 'Device'
  | 'WordConfig' | 'WordEvent' | 'Analytics'
  | 'SystemHealth' | 'AuditLog' | 'all';

export type AppAbility = PureAbility<[Actions, Subjects]>;

export function defineAbilitiesFor(user: JwtPayload): AppAbility {
  const { can, cannot, build } = new AbilityBuilder<AppAbility>(PureAbility);

  if (user.role === 'ADMIN') {
    // Admin: system management ONLY
    can('manage', 'User');
    can('manage', 'Household');
    can('read', 'Device');           // Read device inventory, NOT activity
    can('read', 'SystemHealth');
    can('read', 'AuditLog');

    // EXPLICIT DENY: Admin cannot touch user activity data
    cannot('read', 'WordConfig');
    cannot('read', 'WordEvent');
    cannot('read', 'Analytics');
  }

  if (user.role === 'OWNER') {
    // Household owner: full access to OWN household data only
    can('manage', 'WordConfig', { householdId: user.householdId });
    can('read', 'WordEvent', { householdId: user.householdId });
    can('read', 'Analytics', { householdId: user.householdId });
    can('manage', 'Device', { householdId: user.householdId });
    can('read', 'User', { householdId: user.householdId });
  }

  if (user.role === 'MEMBER') {
    // Household member: read-only access to own household
    can('read', 'WordEvent', { householdId: user.householdId });
    can('read', 'Analytics', { householdId: user.householdId });
    can('read', 'WordConfig', { householdId: user.householdId });
  }

  return build();
}
```

#### Layer 2: PostgreSQL Row-Level Security (Database Level)

```sql
-- Create a restricted database role for the admin API connection
CREATE ROLE app_admin NOINHERIT;

-- Admin can access user management tables
GRANT SELECT, INSERT, UPDATE ON users, households, devices TO app_admin;

-- Admin CANNOT access activity tables AT ALL
REVOKE ALL ON word_events, word_configs, analytics_hourly, analytics_daily
    FROM app_admin;

-- RLS on word_events: only household members can see their data
ALTER TABLE word_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY household_isolation ON word_events
    USING (household_id = current_setting('app.current_household')::UUID);

-- Force RLS even for table owners
ALTER TABLE word_events FORCE ROW LEVEL SECURITY;
```

#### Layer 3: Separate API Modules (Architectural Level)

```typescript
// admin.module.ts — Completely separate module with its own routes
@Module({
  imports: [UsersModule, HouseholdsModule, SystemHealthModule],
  controllers: [AdminUsersController, AdminHouseholdsController, AdminSystemController],
  // NOTE: Does NOT import EventsModule, AnalyticsModule, or WordConfigModule
})
export class AdminModule {}
```

### 4.3 Admin API Endpoints

```
# User Management
GET    /admin/users                    → List users (name, email, household — NO activity)
GET    /admin/users/:id                → User details (NO event counts or analytics)
PATCH  /admin/users/:id                → Update user (role, status)
DELETE /admin/users/:id                → Deactivate user

# Household Management
GET    /admin/households               → List households (name, member count — NO word configs)
POST   /admin/households               → Create household
PATCH  /admin/households/:id           → Update household metadata
DELETE /admin/households/:id           → Archive household

# System Health (NO user activity data)
GET    /admin/system/health            → API health, DB connectivity, Redis status
GET    /admin/system/queues            → Queue depths, processing rates, error counts
GET    /admin/system/costs             → Server cost metrics (if integrated with cloud API)
GET    /admin/system/audit-log         → Admin action audit trail
```

### 4.4 Audit Trail

Every admin action must be logged:

```typescript
// admin-audit.interceptor.ts
@Injectable()
export class AdminAuditInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest();
    const adminId = request.user.sub;
    const action = `${request.method} ${request.url}`;

    return next.handle().pipe(
      tap(() => {
        this.auditService.log({
          adminId,
          action,
          targetResource: request.params,
          timestamp: new Date(),
          ip: request.ip,
        });
      }),
    );
  }
}
```

---

## 5. Hosting Comparison

### 5.1 Requirements for This App

- NestJS API server (Docker container)
- PostgreSQL database (managed, with backups)
- Redis (for BullMQ queues)
- Low initial traffic, needs to scale later
- Budget: minimize cost during MVP phase

### 5.2 Platform Comparison

| Feature | Railway | Render | Fly.io | DigitalOcean App Platform | AWS Lightsail |
|---------|---------|--------|--------|---------------------------|---------------|
| **Monthly Cost (MVP)** | ~$10-20 + usage | ~$14 (web + DB) | ~$10-15 (usage) | ~$17 (basic + DB) | ~$25 (container + DB) |
| **Managed PostgreSQL** | ✅ One-click | ✅ Built-in HA | ⚠️ Self-managed | ✅ Managed | ✅ Managed |
| **Managed Redis** | ✅ One-click | ✅ Add-on | ⚠️ Self-managed | ❌ (use external) | ❌ (use external) |
| **Free Tier** | ❌ (trial credits) | ✅ 750 hrs/mo | ✅ Trial credits | ❌ | ❌ (3-mo trial) |
| **Deploy from Git** | ✅ Excellent | ✅ Excellent | ✅ Good | ✅ Good | ⚠️ Manual/CI |
| **Auto-scaling** | ⚠️ Manual | ✅ Built-in | ✅ Built-in | ✅ Basic | ❌ Manual |
| **Docker Support** | ✅ | ✅ | ✅ Native | ✅ | ✅ |
| **DX / Simplicity** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐ |
| **Production Readiness** | ⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ |
| **Growth Path** | Scale vertically | Scale + HA | Global edge | Migrate to DO K8s | Migrate to ECS/RDS |

### 5.3 Recommendation by Phase

| Phase | Recommendation | Why | Est. Monthly Cost |
|-------|---------------|-----|-------------------|
| **MVP / Development** | **Railway** | Fastest DX, one-click Postgres + Redis, git deploy | $10-25 |
| **Early Production** | **Render** | Free tier available, built-in auto-scaling, managed HA Postgres, predictable pricing | $14-50 |
| **Growth / Scale** | **Fly.io** or **DigitalOcean** | Fly.io for global edge; DO for predictable enterprise pricing | $50-150 |
| **Enterprise** | **AWS (ECS + RDS)** | Migrate from Lightsail when you need multi-AZ, compliance, advanced monitoring | $100+ |

### 5.4 Recommended Stack: **Railway (MVP) → Render (Production)**

**Railway for MVP:**
- Deploy NestJS, PostgreSQL, and Redis in one project
- `railway.json` or Dockerfile-based deployment
- Instant preview environments for PRs

**Render for Production:**
- Managed PostgreSQL with automated backups and PITR
- Built-in auto-scaling for the web service
- Add Redis via Render's native add-on
- Predictable billing (no surprise charges)

### 5.5 Redis Hosting Note

BullMQ requires Redis. Options:
- **Railway/Render:** Built-in Redis services
- **Upstash:** Serverless Redis with pay-per-request pricing (excellent for low-traffic MVP)
- **Redis Cloud:** Free 30MB tier, managed clustering for scale

---

## 6. Offline Event Queuing (Capacitor)

### 6.1 Architecture Overview

```
┌──────────────────────────────────────────────────────┐
│                    Mobile App (Capacitor)             │
│                                                      │
│  Word Detection Engine                               │
│       │                                              │
│       ▼                                              │
│  ┌─────────────────┐    ┌──────────────────────┐    │
│  │ Event Queue     │    │ Network Monitor      │    │
│  │ (SQLite/IndexDB)│◄───│ (@capacitor/network) │    │
│  │                 │    └──────────────────────┘    │
│  │ • FIFO order    │                                │
│  │ • Retry count   │    ┌──────────────────────┐    │
│  │ • Temp UUID     │───►│ Sync Engine          │    │
│  │ • Pending state │    │ • Batch upload       │    │
│  └─────────────────┘    │ • Exponential retry  │    │
│                          │ • Conflict resolve   │    │
│                          └──────────┬───────────┘    │
└─────────────────────────────────────┼────────────────┘
                                      │
                            POST /events/ingest
                            (batch of events)
                                      │
                                      ▼
                              NestJS Backend
```

### 6.2 Client-Side Event Queue Implementation

```typescript
// event-queue.service.ts (Capacitor/Ionic)
import { Network } from '@capacitor/network';
import { Preferences } from '@capacitor/preferences';

interface QueuedEvent {
  id: string;          // Client-generated UUID
  type: 'WORD_DETECTED';
  payload: {
    wordConfigId: string;
    word: string;
    confidence: number;
    detectedAt: string; // ISO 8601 timestamp from device
    deviceId: string;
  };
  status: 'pending' | 'syncing' | 'failed';
  retryCount: number;
  queuedAt: string;
}

export class EventQueueService {
  private readonly QUEUE_KEY = 'event_queue';
  private readonly MAX_RETRIES = 5;
  private readonly BATCH_SIZE = 50;
  private syncInProgress = false;

  constructor(private api: ApiService) {
    // Listen for connectivity changes
    Network.addListener('networkStatusChange', (status) => {
      if (status.connected) {
        this.syncQueue();
      }
    });
  }

  /** Enqueue an event immediately (even offline) */
  async enqueue(event: Omit<QueuedEvent, 'id' | 'status' | 'retryCount' | 'queuedAt'>): Promise<void> {
    const queuedEvent: QueuedEvent = {
      ...event,
      id: crypto.randomUUID(),
      status: 'pending',
      retryCount: 0,
      queuedAt: new Date().toISOString(),
    };

    const queue = await this.getQueue();
    queue.push(queuedEvent);
    await this.saveQueue(queue);

    // Try to sync immediately if online
    const { connected } = await Network.getStatus();
    if (connected) {
      this.syncQueue();
    }
  }

  /** Process the queue in batches */
  async syncQueue(): Promise<void> {
    if (this.syncInProgress) return;
    this.syncInProgress = true;

    try {
      let queue = await this.getQueue();
      const pending = queue.filter(e => e.status === 'pending' && e.retryCount < this.MAX_RETRIES);

      // Process in batches
      for (let i = 0; i < pending.length; i += this.BATCH_SIZE) {
        const batch = pending.slice(i, i + this.BATCH_SIZE);
        const batchIds = new Set(batch.map(e => e.id));

        try {
          // Mark as syncing
          queue = queue.map(e =>
            batchIds.has(e.id) ? { ...e, status: 'syncing' as const } : e
          );
          await this.saveQueue(queue);

          // Send batch to server
          const response = await this.api.post('/events/ingest', {
            events: batch.map(e => e.payload),
            clientEventIds: batch.map(e => e.id),
          });

          // Remove successfully synced events
          const syncedIds = new Set(response.syncedIds);
          queue = queue.filter(e => !syncedIds.has(e.id));
          await this.saveQueue(queue);

        } catch (error) {
          // Increment retry count for failed batch
          queue = queue.map(e =>
            batchIds.has(e.id)
              ? { ...e, status: 'pending' as const, retryCount: e.retryCount + 1 }
              : e
          );
          await this.saveQueue(queue);

          // Exponential backoff before next batch
          await this.delay(Math.pow(2, batch[0]?.retryCount ?? 1) * 1000);
        }
      }

      // Remove events that exceeded max retries (move to dead letter log)
      const deadLetters = queue.filter(e => e.retryCount >= this.MAX_RETRIES);
      if (deadLetters.length > 0) {
        console.error('Events exceeded max retries:', deadLetters);
        // Optionally: store in separate dead-letter key for investigation
      }
      queue = queue.filter(e => e.retryCount < this.MAX_RETRIES);
      await this.saveQueue(queue);

    } finally {
      this.syncInProgress = false;
    }
  }

  /** Persistent storage via Capacitor Preferences (or use SQLite for large queues) */
  private async getQueue(): Promise<QueuedEvent[]> {
    const { value } = await Preferences.get({ key: this.QUEUE_KEY });
    return value ? JSON.parse(value) : [];
  }

  private async saveQueue(queue: QueuedEvent[]): Promise<void> {
    await Preferences.set({ key: this.QUEUE_KEY, value: JSON.stringify(queue) });
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

### 6.3 Server-Side Batch Ingestion Endpoint

```typescript
// events.controller.ts
@Controller('events')
@UseGuards(JwtAuthGuard)
export class EventsController {
  @Post('ingest')
  @HttpCode(200)
  async ingest(
    @Body() dto: IngestEventsDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const results = await this.eventsService.ingestBatch(
      dto.events,
      dto.clientEventIds,
      user.householdId,
    );

    return {
      syncedIds: results.synced,   // Successfully processed
      duplicateIds: results.dupes, // Already existed (idempotent)
      failedIds: results.failed,   // Validation errors
    };
  }
}
```

### 6.4 Idempotency Strategy

```typescript
// events.service.ts
async ingestBatch(events: EventPayload[], clientIds: string[], householdId: string) {
  // Check for duplicates using client-generated UUIDs
  const existing = await this.prisma.$queryRaw<{ client_event_id: string }[]>`
    SELECT client_event_id FROM word_events
    WHERE client_event_id = ANY(${clientIds})
    AND household_id = ${householdId}::uuid
  `;
  const existingIds = new Set(existing.map(e => e.client_event_id));

  const newEvents = events.filter((_, i) => !existingIds.has(clientIds[i]));
  const newIds = clientIds.filter(id => !existingIds.has(id));

  // Enqueue new events for processing
  for (let i = 0; i < newEvents.length; i++) {
    await this.wordEventsQueue.add('process', {
      ...newEvents[i],
      clientEventId: newIds[i],
      householdId,
    });
  }

  return {
    synced: newIds,
    dupes: clientIds.filter(id => existingIds.has(id)),
    failed: [],
  };
}
```

### 6.5 Storage Recommendation

| Queue Size | Storage | Library |
|------------|---------|---------|
| < 1,000 events | `@capacitor/preferences` (JSON) | Built-in |
| 1,000 - 100,000 events | `@capacitor-community/sqlite` | SQLite with proper indexing |
| > 100,000 events | SQLite + background sync worker | Consider data archival |

---

## 7. Data Model Design

### 7.1 Entity Relationship Diagram

```
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│   Household  │       │     User     │       │    Device    │
├──────────────┤       ├──────────────┤       ├──────────────┤
│ id (PK)      │◄──┐   │ id (PK)      │       │ id (PK)      │
│ name         │   ├───│ householdId  │   ┌───│ userId       │
│ createdAt    │   │   │ email        │   │   │ householdId  │
│ updatedAt    │   │   │ passwordHash │   │   │ name         │
└──────┬───────┘   │   │ name         │───┘   │ platform     │
       │           │   │ role (enum)  │       │ pushToken    │
       │           │   │ authProvider │       │ lastSeenAt   │
       │           │   │ createdAt    │       └──────────────┘
       │           │   └──────────────┘
       │           │
       │           │   ┌──────────────┐       ┌──────────────────┐
       │           │   │  WordConfig  │       │    WordEvent      │
       │           │   ├──────────────┤       ├──────────────────┤
       │           ├───│ householdId  │       │ id (PK)          │
       │               │ id (PK)      │◄──────│ wordConfigId     │
       │               │ word         │       │ householdId      │
       └───────────────│ language     │       │ deviceId         │
                       │ isActive     │       │ detectedAt (PK)  │
                       └──────────────┘       │ confidence       │
                                              │ clientEventId    │
                                              │ metadata (JSONB) │
                                              │ syncedAt         │
                                              └──────────────────┘
                                                      │
                                              ┌───────▼──────────┐
                                              │  AnalyticsCache  │
                                              ├──────────────────┤
                                              │ householdId      │
                                              │ wordConfigId     │
                                              │ period (hour/day)│
                                              │ detectionCount   │
                                              │ avgConfidence    │
                                              │ minConfidence    │
                                              │ maxConfidence    │
                                              └──────────────────┘
```

### 7.2 Privacy Boundaries

The data model enforces privacy through **household-scoped isolation**:

```
┌─────────────────────────────────────────────────────────────┐
│ Household "Smith Family" (tenant boundary)                   │
│                                                             │
│  Users: Mom (OWNER), Dad (MEMBER), Grandma (MEMBER)        │
│  Devices: Mom's iPhone, Dad's Pixel, Kitchen iPad           │
│  WordConfigs: "mama", "dada", "dog", "ball"                │
│  WordEvents: [thousands of detection events]                │
│  Analytics: [hourly/daily rollups]                          │
│                                                             │
│  ✅ All members can see all household analytics              │
│  ✅ Owner can manage word configs and devices                │
│  ❌ Cannot see ANY data from other households               │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ ADMIN (system role — outside all households)                 │
│                                                             │
│  ✅ Can see: "Smith Family" exists, has 3 members           │
│  ❌ Cannot see: which words they track, detection counts    │
│  ❌ Cannot see: any WordEvents, Analytics, WordConfigs      │
└─────────────────────────────────────────────────────────────┘
```

### 7.3 Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| **Tenant key** | `householdId` on every data table | All queries naturally scoped to household |
| **UUID primary keys** | UUIDs everywhere | Safe for client-generated IDs, no enumeration attacks |
| **Partitioned events table** | Monthly RANGE partitions on `detected_at` | Fast time-range queries, instant partition drops for retention |
| **Composite PK on events** | `(detected_at, id)` | Required for partitioned tables; optimizes time-range scans |
| **Separate analytics cache** | Materialized views + scheduled refresh | Avoids expensive COUNT/AVG on millions of event rows |
| **JSONB metadata on events** | Flexible schema for device context | OS version, app version, ambient noise level, etc. |
| **Soft delete for users** | `deactivatedAt` timestamp | Preserve referential integrity in event history |

### 7.4 Row-Level Security Setup

```sql
-- Set the tenant context on every connection from the NestJS app
-- (typically in a Prisma middleware or connection pool hook)
SET app.current_household = '<household-uuid>';

-- RLS policies for all tenant-scoped tables
ALTER TABLE word_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE word_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY household_access ON word_events
    USING (household_id = current_setting('app.current_household')::UUID);

CREATE POLICY household_access ON word_configs
    USING (household_id = current_setting('app.current_household')::UUID);

-- Admin database role has NO access to these tables
REVOKE ALL ON word_events, word_configs FROM app_admin_role;
```

### 7.5 Prisma Middleware for Tenant Scoping

```typescript
// prisma-tenant.middleware.ts
@Injectable()
export class PrismaTenantMiddleware implements NestMiddleware {
  constructor(private prisma: PrismaService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const user = req.user as JwtPayload;
    if (user?.householdId) {
      // Set PostgreSQL session variable for RLS
      await this.prisma.$executeRaw`
        SET app.current_household = ${user.householdId}
      `;
    }
    next();
  }
}
```

### 7.6 Migration Strategy

**Recommended approach:**
1. Use Prisma Migrate for all standard tables (users, households, devices, word_configs, refresh_tokens)
2. Use raw SQL migrations for the partitioned `word_events` table (Prisma doesn't natively support partitioned tables)
3. Use a scheduled job (cron via BullMQ repeatable job) to create future partitions ahead of time

```typescript
// partition-manager.processor.ts
@Processor('system-tasks')
export class PartitionManagerProcessor extends WorkerHost {
  // Runs monthly: creates next month's partition
  async process(job: Job) {
    const nextMonth = addMonths(new Date(), 1);
    const start = startOfMonth(nextMonth).toISOString().split('T')[0];
    const end = startOfMonth(addMonths(nextMonth, 1)).toISOString().split('T')[0];
    const tableName = `word_events_${format(nextMonth, 'yyyy_MM')}`;

    await this.prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS ${tableName}
      PARTITION OF word_events
      FOR VALUES FROM ('${start}') TO ('${end}');

      CREATE INDEX IF NOT EXISTS idx_${tableName}_household_time
      ON ${tableName} (household_id, detected_at DESC);
    `);
  }
}
```

---

## Summary: Technology Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| **Runtime** | Node.js 22 LTS + NestJS 11 | TypeScript strict mode |
| **ORM** | Prisma 6 | Schema-first, generated client |
| **Database** | PostgreSQL 17 | Partitioned events table, RLS |
| **Queue** | BullMQ 5 + Redis 7 | Event processing, scheduled jobs |
| **Auth** | `@nestjs/jwt` + `google-auth-library` + `apple-signin-auth` | Server-side token verification |
| **Authorization** | CASL + NestJS Guards | RBAC with explicit deny for admin |
| **Monitoring** | Bull Board + Pino logger | Queue dashboard + structured logging |
| **Hosting (MVP)** | Railway | One-click Postgres + Redis |
| **Hosting (Prod)** | Render | Managed HA Postgres, auto-scaling |
| **Mobile** | Capacitor + Ionic/React | Offline queue with SQLite |

---

## Sources

### Event-Driven Architecture
- [NestJS Queue Management (DeepWiki)](https://deepwiki.com/nestjs/docs.nestjs.com/7.1-queue-management)
- [BullMQ NestJS Integration (Official)](https://docs.bullmq.io/guide/nestjs)
- [BullMQ DLQ Patterns (dev.to)](https://dev.to/ronak_navadia/level-up-your-nestjs-app-with-bullmq-queues-dlqs-bull-board-5hnn)

### ORM Comparison
- [NestJS ORM Comparison 2025 (dev.to)](https://dev.to/sasithwarnakafonseka/best-orm-for-nestjs-in-2025-drizzle-orm-vs-typeorm-vs-prisma-229c)
- [Prisma Performance Benchmarks](https://www.prisma.io/blog/performance-benchmarks-comparing-query-latency-across-typescript-orms-and-databases)
- [Node.js ORMs in 2025 (thedataguy.pro)](https://thedataguy.pro/blog/2025/12/nodejs-orm-comparison-2025/)

### Authentication
- [NestJS Refresh Token Rotation (dev.to)](https://dev.to/zenstok/how-to-implement-refresh-tokens-with-token-rotation-in-nestjs-1deg)
- [NestJS Auth Best Practices (AST Consulting)](https://astconsulting.in/java-script/nodejs/nestjs/nestjs-authentication-best-practices)
- [Complete NestJS Auth with Prisma & Redis](https://js.elitedev.in/js/build-complete-nestjs-authentication-system-with-refresh-tokens-prisma-and-redis/)

### RBAC & Admin
- [RBAC with CASL in NestJS (HanabiTech)](https://hanabitech.com/blog/role-based-access-control-casl-nestjs)
- [RBAC Guards in NestJS (Syskool)](https://syskool.com/role-based-access-control-rbac-and-guards-in-nestjs/)
- [NestJS Auth & RBAC Guide (mehran.codes)](https://mehran.codes/blog/nestjs-authentication-authorization-jwt-rbac-guide)

### Hosting
- [Render vs Railway 2026 (designrevision.com)](https://designrevision.com/blog/render-vs-railway)
- [PostgreSQL Hosting Pricing 2025 (Bytebase)](https://www.bytebase.com/blog/postgres-hosting-options-pricing-comparison/)
- [AWS Lightsail Pricing](https://aws.amazon.com/lightsail/pricing/)
- [Deploy NestJS on Lightsail (dev.to)](https://dev.to/georges_heloussato_d6ff14/complete-guide-deploy-nestjs-api-with-postgresql-on-aws-lightsail-3p6n)

### Offline-First
- [Offline-First Sync Patterns (DevelopersVoice)](https://developersvoice.com/blog/mobile/offline-first-sync-patterns/)
- [Offline-First Architecture Guide (CodingClave)](https://codingclave.com/blog/offline-first-architecture-syncing-data-reliably-in-mobile-apps)

### Multi-Tenant Data Model
- [PostgreSQL RLS for Multi-Tenancy (ricofritzsche.me)](https://ricofritzsche.me/mastering-postgresql-row-level-security-rls-for-rock-solid-multi-tenancy/)
- [Multi-Tenant Schemas in PostgreSQL (OneUptime)](https://oneuptime.com/blog/post/2026-01-25-multi-tenant-schemas-postgresql/view)
- [Time-Based Partitioning in PostgreSQL (OneUptime)](https://oneuptime.com/blog/post/2026-01-26-time-based-partitioning-postgresql/view)

### Time-Series Data
- [TimescaleDB Best Practices (Tiger Data)](https://www.tigerdata.com/learn/best-practices-time-series-data-modeling-single-or-multiple-partitioned-tables-aka-hypertables)
- [PostgreSQL Partitioning (Official Docs)](https://www.postgresql.org/docs/current/ddl-partitioning.html)
- [pg_partman Automation (Leapcell)](https://leapcell.io/blog/automating-postgresql-partitioning-for-large-scale-time-series-data-with-pg-partman)

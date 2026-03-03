# Naysmith

> **Privacy-first parenting awareness tool.** Always-listening, on-device word tracking — know how often you say "no" to your toddler, and watch the trend improve over time.

Naysmith listens for configurable words and phrases (starting with "no") using a fully on-device AI pipeline — no audio ever leaves your phone. Detections are synced to a self-hosted backend for multi-device family analytics.

[![License: GPL v2](https://img.shields.io/badge/License-GPL_v2-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11-red)](https://nestjs.com/)

---

## Table of Contents

- [What It Does](#what-it-does)
- [System Architecture](#system-architecture)
- [On-Device Audio Pipeline](#on-device-audio-pipeline)
- [Backend API Architecture](#backend-api-architecture)
- [Database Schema](#database-schema)
- [Analytics Pipeline](#analytics-pipeline)
- [Mobile App Architecture](#mobile-app-architecture)
- [Privacy Model](#privacy-model)
- [Deployment Model](#deployment-model)
- [Getting Started](#getting-started)
- [Repository Structure](#repository-structure)
- [Security](#security)

---

## What It Does

- 🎤 **Always-listening** foreground service on Android (Capacitor + native plugin)
- 🧠 **On-device NLP**: Silero VAD → ECAPA-TDNN speaker verification → Whisper.cpp transcription → keyword matching
- 📊 **Analytics**: hourly/daily/weekly/monthly rollups, trend sparklines, time-of-day breakdowns
- 👨‍👩‍👧 **Family sharing**: household model supports multiple enrolled users, invite-code based joining
- 🔒 **Privacy-first**: raw audio and transcripts never leave the device; only discrete detection events are synced
- 📱 **Mobile-first**: React + Capacitor, deployable as Android APK (no app store required)

---

## System Architecture

The complete Naysmith system has two logical planes: an **on-device processing plane** that runs entirely within the mobile app, and a **cloud plane** (self-hosted) that stores structured events and serves analytics.

```mermaid
graph TB
    subgraph Device["📱 Android Device"]
        direction TB
        MIC["🎤 Microphone\n(16kHz mono PCM)"]
        FS["Android Foreground\nService + AudioRecord"]
        CAP["Capacitor Bridge\n(ArrayBuffer transfer)"]

        subgraph Workers["Web Workers (WASM)"]
            direction LR
            VAD["Silero VAD\n(30ms chunks\n<1ms/chunk)"]
            SID["ECAPA-TDNN\nSpeaker ID\n(192-dim embedding\ncosine ≥ 0.65)"]
            WSP["Whisper.cpp tiny.en\nQ5_1 WASM\n(lazy-loaded\n~100MB)"]
        end

        KW["Keyword Matcher\n(Levenshtein fuzzy\n<1ms for 20 words)"]
        LQ["Local SQLite Queue\n(SQLCipher encrypted\nUUIDv7 events)"]
        SYNC["Sync Service\n(batch 100 events\nexponential backoff)"]
        BAT["Battery Manager\n(Low/Balanced/High\nauto-downgrade <20%)"]
    end

    subgraph UI["📱 React App (Capacitor WebView)"]
        direction LR
        DASH["Dashboard\n(today count\ntrend sparkline)"]
        ANA["Analytics\n(charts, word breakdown\ntime-of-day)"]
        WL["Word List\n(configure tracked words)"]
        SET["Settings\n(enrollment, battery mode)"]
        ENR["Voice Enrollment\n(3-5 samples → embedding)"]
    end

    subgraph API["☁️ NestJS API (self-hosted)"]
        direction TB
        GW["Global Guards\n(JwtAuth + Throttler)"]
        AUTH["Auth Module\n(JWT + refresh rotation\nGoogle OAuth)"]
        EVT["Events Module\n(ingest + BullMQ queue)"]
        PROC["WordEvent Processor\n(BullMQ worker\nidempotent upsert)"]
        ANA_API["Analytics Module\n(summary, trend,\nword breakdown,\ntime-of-day)"]
        ROLL["Rollup Service\n(hourly → daily →\nweekly → monthly)"]
        SCHED["Scheduler\n(@Cron triggers\nbatch parallel)"]
        ADM["Admin Module\n(user management\naudit logs)"]
    end

    subgraph DB["🗄️ PostgreSQL"]
        direction LR
        T1["word_events\n(UUIDv7 id)"]
        T2["analytics_rollups\n(pre-aggregated)"]
        T3["users / households\ndevices / word_configs\nrefresh_tokens"]
    end

    subgraph QUEUE["⚡ Redis + BullMQ"]
        Q1["word-events queue"]
        Q2["BullBoard\n(dev only)"]
    end

    MIC --> FS --> CAP
    CAP -->|"postMessage\nTransferable\nArrayBuffer"| VAD
    VAD -->|"speech segment"| SID
    SID -->|"owner verified"| WSP
    WSP -->|"transcript"| KW
    KW -->|"WordEvent\n{id, word, confidence,\ndetectedAt}"| LQ
    LQ -->|"batch sync\nHTTPS"| EVT
    BAT -.->|"mode config"| Workers

    EVT --> GW --> PROC --> T1
    T1 --> ROLL --> T2
    SCHED --> ROLL
    T2 --> ANA_API
    ANA_API --> DASH & ANA

    AUTH --> T3
    WL -.->|"word config\nCRUD"| API
    SET -.->|"device reg\nenrollment status"| API
    ENR -.->|"enrollment status\n(NOT audio)"| API
    ADM --> T3

    PROC --> QUEUE
    QUEUE --> Q1

    style Device fill:#f0f9ff,stroke:#0369a1
    style Workers fill:#e0f2fe,stroke:#0284c7
    style API fill:#fef3c7,stroke:#d97706
    style DB fill:#f0fdf4,stroke:#16a34a
    style QUEUE fill:#fdf4ff,stroke:#9333ea
    style UI fill:#fff7ed,stroke:#ea580c
```

---

## On-Device Audio Pipeline

The audio pipeline is the core privacy-preserving mechanism. Audio never leaves the device — only discrete structured events (word detected, timestamp, confidence score) are synced.

```mermaid
flowchart TD
    A["🎤 AudioRecord\n16kHz mono PCM\nAndroid Foreground Service"] -->|"Capacitor bridge\nArrayBuffer transfer\n(ping-pong pool × 6)"| B

    B["AudioWorklet Processor\nBuffer to 4096 samples\n= 256ms @ 16kHz\n~3.9 msgs/sec"] -->|"postMessage\nTransferable"| C

    C{"Silero VAD\nONNX Runtime WASM\n30ms frames\n<1ms each"}

    C -->|"silence / noise"| DROP1["⬛ Drop frame\n(no processing)"]
    C -->|"speech detected"| D

    D["Accumulate speech segment\nAudioIngestQueue\n(max depth 12 = ~3s)\noverrun → drop oldest"]

    D --> E{"RMS Energy\npre-filter\nthreshold 0.01"}
    E -->|"too quiet"| DROP2["⬛ Skip\n(avoid Whisper\nwaste on silence)"]
    E -->|"sufficient energy"| F

    F["ECAPA-TDNN\nSpeaker Verification\nONNX Runtime WASM\n192-dim embedding\ncosine similarity"]

    F -->|"similarity < 0.65\n(TV / child / guest)"| DROP3["⬛ Reject\n(not enrolled user)"]
    F -->|"similarity ≥ 0.65\n(enrolled parent)"| G

    G["Whisper.cpp tiny.en Q5_1\nSingle-threaded WASM\n~100MB memory\n<2× real-time\nLazy-loaded on first speech"]

    G -->|"transcript + token\nprobability scores"| H

    H["Keyword Matcher\nNormalized Levenshtein\ndistance ≤ 0.2\nO(W×T×L) < 1ms\nfor 20 words × 30 tokens"]

    H -->|"no match"| DROP4["⬛ No event"]
    H -->|"match found"| I

    I["Create WordEvent\n{\n  id: UUIDv7,\n  wordConfigId,\n  deviceId,\n  confidence,\n  detectedAt\n}"]

    I --> J["Zero audio buffer\nFloat32Array.fill(0)\nin finally block\n(privacy cleanup)"]

    J --> K["Write to SQLite\n(SQLCipher encrypted)\nstatus: pending"]

    K --> L{"Network\navailable?"}
    L -->|"offline"| M["Queue in SQLite\nRetry on reconnect\nExponential backoff\n1s → 2s → 4s → 60s max"]
    L -->|"online"| N["Batch sync\nmax 100 events\nPOST /api/v1/events/ingest\nJWT authenticated"]

    M -->|"network restored"| N

    N --> O["Mark synced\nPrune after 24h"]

    subgraph BatteryModes["⚡ Battery Mode Impact"]
        direction LR
        LP["Low Power\n<20% battery\nVAD threshold ↑\nSID threshold 0.55\n90s chunks\nNo Whisper Worker\n(terminate → free 100MB)"]
        BAL["Balanced (default)\nFull pipeline\n60s chunks\nSpeaker ID full\nAuto-downgrade <20%"]
        HA["High Accuracy\nSensitive VAD\n30s chunks\nContext detection\nFull pipeline"]
    end

    style DROP1 fill:#fee2e2
    style DROP2 fill:#fee2e2
    style DROP3 fill:#fee2e2
    style DROP4 fill:#fee2e2
    style BatteryModes fill:#fef9c3
```

### Key Performance Numbers

| Stage | Processing Time | Memory |
|-------|----------------|--------|
| Silero VAD | <1ms per 30ms chunk | ~10MB |
| ECAPA-TDNN Speaker ID | ~5ms per segment | ~25MB |
| Whisper tiny.en Q5_1 | <2× real-time | ~100MB |
| Keyword Matcher (20 words) | <1ms | negligible |
| **Total budget (8h, Balanced)** | **~12.7% battery drain** | **~180MB peak** |

---

## Backend API Architecture

```mermaid
graph TB
    CLIENT["Mobile App\n(apiFetch + JWT)"] -->|"HTTPS\nBearer token"| MAIN

    subgraph MAIN["apps/api — NestJS 11"]
        direction TB

        subgraph GLOBAL["Global Layer (every request)"]
            direction LR
            HELM["Helmet\n(security headers)"]
            CORS["CORS\n(versioned)"]
            BODY["Body Limit\n100KB global\n1MB /events/ingest"]
            THR["ThrottlerGuard\n60 req/min global\n5/min auth endpoints"]
            JWT["JwtAuthGuard\n(APP_GUARD)\nverify Bearer token\n@Public() opt-out"]
            PIPE["ValidationPipe\n(whitelist, transform)"]
        end

        HELM --> CORS --> BODY --> THR --> JWT --> PIPE

        subgraph MODULES["Feature Modules"]
            direction TB
            AUTH_M["AuthModule\n/auth/register POST\n/auth/login POST\n/auth/oauth/google POST\n/auth/refresh POST\n/auth/logout POST"]
            USR_M["UsersModule\n/users/me GET/PATCH\n/users/me/settings PATCH"]
            HH_M["HouseholdsModule\n/households/mine GET\n/households/invite POST\n/households/join POST"]
            DEV_M["DevicesModule\n/devices GET/POST\n/devices/:id DELETE"]
            WRD_M["WordsModule\n/words GET/POST\n/words/:id PATCH/DELETE"]
            EVT_M["EventsModule\n/events/ingest POST\n(batch, idempotent)"]
            ANA_M["AnalyticsModule\n/analytics/summary\n/analytics/trend\n/analytics/words\n/analytics/time-of-day"]
            ADM_M["AdminModule\n/admin/users\n/admin/users/:id/status\n@Roles(ADMIN) guard\nfail-closed"]
        end

        PIPE --> MODULES

        subgraph QUEUE["Queue Layer"]
            BULL["BullMQ\nword-events queue\n(Redis)"]
            PROC["WordEventProcessor\n@Processor decorator\nidempotent upsert\nUUIDv7 dedup"]
            BOARD["BullBoard UI\n(dev only\nNODE_ENV check)"]
        end

        EVT_M -->|"addBulk()"| BULL --> PROC

        subgraph ANALYTICS_LAYER["Analytics Layer"]
            SCHED_M["AnalyticsScheduler\n@Cron EVERY_HOUR\n@Cron EVERY_DAY_AT_1AM\n@Cron '0 2 * * 1' weekly\n@Cron '0 3 1 * *' monthly"]
            ROLL_M["RollupService\ncomputeRollup() generic\nBatch 10 users parallel\nPromise.allSettled\nPrisma $transaction upsert"]
        end

        SCHED_M --> ROLL_M

        PRISMA["PrismaService\n@Global() module\nPostgreSQL\nsoft-deletes\nexactOptionalPropertyTypes"]
    end

    subgraph AUTH_FLOW["Auth Flow"]
        direction LR
        REG["register()\nbcrypt 12 rounds\ncreate household\ngenerate JWT pair"]
        LOG["login()\nbcrypt.compare\ncheck ACTIVE status"]
        OAU["oauthGoogle()\nverify Google idToken\nauto-create user"]
        REF["refresh()\ntoken family rotation\nreuse detection → revoke all"]
        OUT["logout()\nrevoke entire family"]
    end

    AUTH_M --> AUTH_FLOW
    MODULES --> PRISMA
    PROC --> PRISMA
    ROLL_M --> PRISMA

    subgraph INFRA["Infrastructure"]
        PG["PostgreSQL\n(prod: Railway/Render\ndev: Docker Compose)"]
        RD["Redis\n(BullMQ broker)"]
        SW["Swagger /api/docs\n(dev only)"]
    end

    PRISMA --> PG
    BULL --> RD

    style GLOBAL fill:#fef3c7
    style MODULES fill:#f0f9ff
    style QUEUE fill:#fdf4ff
    style ANALYTICS_LAYER fill:#f0fdf4
    style AUTH_FLOW fill:#fff7ed
```

---

## Database Schema

```mermaid
erDiagram
    Household {
        uuid id PK
        string name
        string inviteCode UK
        datetime createdAt
        datetime updatedAt
    }

    User {
        uuid id PK
        string email UK
        string passwordHash "nullable"
        string name
        string oauthProvider "nullable"
        string oauthProviderId "nullable"
        enum role "USER|ADMIN"
        enum status "ACTIVE|SUSPENDED|PENDING_DELETION"
        json settings
        uuid householdId FK
        datetime createdAt
        datetime updatedAt
    }

    RefreshToken {
        uuid id PK
        string tokenHash UK "SHA-256"
        uuid family "for rotation"
        uuid userId FK
        datetime expiresAt
        datetime revokedAt "nullable"
        datetime createdAt
    }

    Device {
        uuid id PK
        uuid userId FK
        string name
        string platform "android|ios|web"
        enum enrollmentStatus "NOT_ENROLLED|ENROLLING|ENROLLED"
        int enrollmentSamples
        datetime lastEnrolledAt "nullable"
        datetime lastSyncAt "nullable"
        datetime registeredAt
        datetime deregisteredAt "nullable"
    }

    WordConfig {
        uuid id PK
        uuid userId FK
        string word
        string phrase "nullable"
        enum category "DISCIPLINE|AFFIRMATION|INSTRUCTION|OTHER"
        bool isActive
        datetime createdAt
        datetime updatedAt
        datetime deletedAt "nullable — soft delete"
    }

    WordEvent {
        uuid id PK "UUIDv7 client-generated"
        uuid userId FK
        uuid deviceId FK
        uuid wordConfigId FK
        float confidence
        datetime detectedAt "client timestamp"
        datetime receivedAt "server timestamp"
    }

    AnalyticsRollup {
        uuid id PK
        uuid userId FK
        uuid wordConfigId FK "nullable — null = total"
        enum period "HOURLY|DAILY|WEEKLY|MONTHLY"
        datetime periodStart
        int count
        float avgConfidence
        datetime createdAt
        datetime updatedAt
    }

    AuditLog {
        uuid id PK
        uuid adminId FK
        string action
        json metadata
        datetime createdAt
    }

    Household ||--o{ User : "has members"
    User ||--o{ Device : "owns"
    User ||--o{ WordConfig : "configures"
    User ||--o{ WordEvent : "generates"
    User ||--o{ AnalyticsRollup : "has rollups"
    User ||--o{ RefreshToken : "has tokens"
    User ||--o{ AuditLog : "admin actions"
    Device ||--o{ WordEvent : "source"
    WordConfig ||--o{ WordEvent : "matched by"
    WordConfig ||--o{ AnalyticsRollup : "rolled up into"
```

---

## Analytics Pipeline

```mermaid
flowchart LR
    subgraph Ingest["📥 Ingest (real-time)"]
        WE["WordEvent\n(UUIDv7 id)\nidempotent upsert"]
    end

    subgraph Rollup["⏱️ Rollup (scheduled)"]
        direction TB
        H["@Cron EVERY_HOUR\nHOURLY rollup\nfrom raw word_events\nGroupBy wordConfigId\nsum count, avg confidence\n$transaction batch upsert"]
        D["@Cron EVERY_DAY_AT_1AM\nDAILY rollup\nfrom HOURLY rollups\naggregated window"]
        W["@Cron Mon 2am\nWEEKLY rollup\nfrom DAILY rollups"]
        M["@Cron 1st 3am\nMONTHLY rollup\nfrom DAILY rollups"]
        H --> D --> W & M
    end

    subgraph Query["📊 Query (on-demand)"]
        direction TB
        SUM["GET /analytics/summary\n→ todayCount, yesterdayCount\n   weeklyAverage, trend (int)"]
        TRD["GET /analytics/trend\n?from&to&granularity\n→ periodStart + count array"]
        WBK["GET /analytics/words\n?from&to\n→ per-word count breakdown"]
        TOD["GET /analytics/time-of-day\n?from&to\n→ $queryRaw GROUP BY HOUR\n24 buckets, no memory load"]
    end

    WE -->|"BullMQ async"| H
    Rollup -->|"reads analytics_rollups\nwhere period=DAILY"| Query

    style Ingest fill:#f0f9ff
    style Rollup fill:#fef3c7
    style Query fill:#f0fdf4
```

**Rollup idempotency:** Each rollup is an `upsert` keyed on `(userId, wordConfigId, period, periodStart)`. Re-running any cron is safe — it produces identical results for the same window. The null `wordConfigId` row stores the per-user total.

---

## Mobile App Architecture

```mermaid
graph TB
    subgraph ReactApp["React App (Capacitor WebView)"]
        direction TB

        subgraph Pages["Pages"]
            direction LR
            P1["Login / Register"]
            P2["Dashboard\n(today count, sparkline\nquick stats)"]
            P3["Analytics\n(trend chart\nword breakdown\ntime-of-day)"]
            P4["Word List\n(CRUD word configs\ncategories)"]
            P5["Settings\n(profile, household\nbattery mode)"]
            P6["Voice Setup\n(guided enrollment\n3-5 samples)"]
        end

        subgraph Services["Services Layer"]
            direction LR
            AS["auth.service.ts\napiFetch() + JWT\nrefresh mutex\ntoken storage"]
            ANA_S["analytics.service.ts\nfetchSummary()\nfetchTrend()\nfetchWordBreakdown()\nfetchTimeOfDay()"]
            WS["words.service.ts\nCRUD word configs"]
            US["user.service.ts\nprofile + settings"]
            SS["sync.service.ts\nbatch event upload\nexponential backoff"]
            LDB["local-db.service.ts\nSQLite (SQLCipher)\npending_events table"]
        end

        subgraph AudioPipeline["Audio Pipeline Services"]
            direction TB
            ACS["audio-pipeline.service.ts\norchestrator\nVAD → SID → Whisper → Matcher"]
            VS["vad.service.ts\nSilero ONNX"]
            SIDS["speaker.service.ts\nECAPA-TDNN ONNX"]
            WSPS["whisper.service.ts\nWhisper.cpp WASM"]
            KMS["keyword-matcher.service.ts\nLevenshtein fuzzy"]
            EQS["event-queue.service.ts\nSQLite write\nevent construction"]
            BATS["battery.service.ts\nmode management\nauto-downgrade"]
            ENR_S["enrollment.service.ts\nembedding storage\nAES-256-GCM"]
        end

        CFG["config.ts\nAPI_BASE\nenvironment vars"]
        QC["QueryClient\nstaleTime: 30s\nretry: 1\nno window refetch"]
    end

    subgraph CapacitorLayer["Capacitor Native Layer"]
        direction LR
        PREF["@capacitor/preferences\nJWT tokens\nuser profile\nbattery mode"]
        NET["@capacitor/network\nconnectivity events\ntrigger sync"]
        DEV["@capacitor/device\nbattery level\nplatform info"]
        FS_PLUG["Custom AudioCapture\nPlugin (Kotlin)\nForeground Service\nAudioRecord 16kHz"]
        SQLITE["@capacitor-community/sqlite\nSQLCipher encrypted\noffline event queue"]
    end

    subgraph WebWorkers["Web Workers (WASM)"]
        direction LR
        VADW["vad.worker.ts\nSilero VAD\nONNX Runtime"]
        SIDW["speaker.worker.ts\nECAPA-TDNN\nONNX Runtime"]
        WSPW["whisper.worker.ts\nWhisper.cpp WASM\nLazy-loaded"]
    end

    Pages --> Services
    Services --> CFG
    AudioPipeline --> CapacitorLayer
    AudioPipeline --> WebWorkers
    Pages --> AudioPipeline
    Services --> CapacitorLayer
    QC -.-> Services

    style ReactApp fill:#fff7ed
    style CapacitorLayer fill:#f0f9ff
    style WebWorkers fill:#e0f2fe
    style AudioPipeline fill:#fdf4ff
```

---

## Privacy Model

```mermaid
flowchart TD
    subgraph OnDevice["🔒 Stays On Device FOREVER"]
        RAW["Raw audio PCM\n(never stored,\nimmediately processed)"]
        TRANSCRIPT["Full transcripts\n(used for matching,\nthen discarded)"]
        EMBED["Speaker embeddings\n(stored encrypted\nAES-256-GCM\nin Capacitor Preferences)"]
        CONTEXT["Surrounding context\nwords\n(stored locally\nfor future features)"]
    end

    subgraph Synced["☁️ Synced to Server"]
        EVENT["WordEvent {\n  wordConfigId,  ← which word\n  deviceId,      ← which device\n  confidence,    ← ML score\n  detectedAt     ← timestamp\n}"]
        NOTE["No surrounding words.\nNo audio snippets.\nNo transcripts.\nNo embeddings."]
    end

    subgraph ServerStores["🗄️ Server Stores"]
        COUNTS["Aggregate counts\nper word, per period\n(analytics rollups)"]
        EVENTS["Individual events\n(word + timestamp\n+ confidence)"]
        USER["User account\nhousehold membership\ndevice registration"]
    end

    RAW -->|"processed\nin-memory only"| TRANSCRIPT
    TRANSCRIPT -->|"matched keywords\nonly"| EVENT
    EMBED -->|"never leaves device"| EMBED
    RAW -->|"zeroed immediately\nfloat32.fill(0)"| DROP["🗑️ Discarded"]

    EVENT --> COUNTS & EVENTS
    USER --> ServerStores

    style OnDevice fill:#dcfce7,stroke:#16a34a
    style Synced fill:#fef9c3,stroke:#ca8a04
    style ServerStores fill:#dbeafe,stroke:#2563eb
```

**Key guarantee:** The NestJS admin module has zero database access to `word_events`, `word_configs`, or `analytics_rollups`. Admins can only manage user accounts — they cannot see what words any user is tracking.

---

## Deployment Model

```mermaid
graph TB
    subgraph Family["👨‍👩‍👦 Family Devices"]
        DA["Dad's Android\nNaysmith APK\n(enrolled: Dad's voice)"]
        MA["Mum's Android\nNaysmith APK\n(enrolled: Mum's voice)"]
    end

    subgraph Self["☁️ Self-Hosted (Railway / Render / VPS)"]
        direction TB
        API_D["NestJS API\nDocker container\nNode 22 Alpine\n(multi-stage build)"]
        PG_D["PostgreSQL\n(managed or\nDocker volume)"]
        RD_D["Redis\n(managed or\nDocker volume)"]
    end

    subgraph Build["🔧 Build Pipeline"]
        direction LR
        MONO["Turborepo monorepo\nnpx turbo run build\n↓\n@naysmith/shared\n@naysmith/api\n@naysmith/mobile"]
        APK["Android APK\nnpx cap sync android\n./gradlew assembleRelease\n(sideloaded — no Play Store)"]
        DOCKER["Docker image\ndocker build apps/api\npush to registry"]
    end

    DA & MA -->|"HTTPS + JWT\nbatch sync\n≤100 events"| API_D
    API_D --> PG_D
    API_D --> RD_D
    Build --> APK
    Build --> DOCKER
    DOCKER --> API_D

    subgraph BranchProt["🔐 Branch Protection"]
        direction LR
        BP["main branch\nRequire PR + approval\nNo direct push\nStatus checks required"]
    end

    style Self fill:#fef3c7
    style Family fill:#f0fdf4
    style BranchProt fill:#fee2e2
```

### Environment Variables (API)

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | ✅ |
| `REDIS_URL` | Redis connection string | ✅ |
| `JWT_SECRET` | Access token signing secret (≥32 chars) | ✅ |
| `JWT_REFRESH_SECRET` | Refresh token signing secret (≥32 chars) | ✅ |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Optional |
| `JWT_ACCESS_EXPIRES_IN` | Access token TTL (default: `15m`) | Optional |
| `NODE_ENV` | `development` or `production` | ✅ |

**Never commit secrets.** Use `.env` locally (gitignored), environment variables in production.

---

## Getting Started

### Prerequisites

- Node 22+ (see `.nvmrc`)
- Docker (for PostgreSQL + Redis)
- Android Studio + SDK (for mobile builds)

### 1. Install dependencies

```bash
npm install
```

### 2. Start infrastructure

```bash
docker compose -f apps/api/docker-compose.yml up -d
```

### 3. Set up environment

```bash
cp apps/api/.env.example apps/api/.env
# Edit DATABASE_URL, REDIS_URL, JWT_SECRET, JWT_REFRESH_SECRET
```

### 4. Run database migrations

```bash
cd apps/api && npx prisma migrate dev
```

### 5. Start development

```bash
# All packages in parallel (Turborepo)
npx turbo run dev

# Or individually:
cd apps/api && npm run start:dev      # NestJS API on :3000
cd apps/mobile && npm run dev         # Vite dev server on :5173
```

### 6. Build for production

```bash
npx turbo run build
```

### 7. Build Android APK

```bash
cd apps/mobile
npx cap sync android
cd android && ./gradlew assembleRelease
```

---

## Repository Structure

```
naysmith/
├── apps/
│   ├── api/                    # NestJS backend
│   │   ├── src/
│   │   │   ├── auth/           # JWT + OAuth + refresh rotation
│   │   │   ├── users/          # User profile + settings
│   │   │   ├── households/     # Family grouping + invite codes
│   │   │   ├── devices/        # Device registration + enrollment status
│   │   │   ├── words/          # Word config CRUD (soft-delete)
│   │   │   ├── events/         # Event ingest endpoint
│   │   │   ├── analytics/      # Summary, trend, rollup, scheduler
│   │   │   ├── admin/          # User management (no event data access)
│   │   │   ├── queue/          # BullMQ processor + constants
│   │   │   └── prisma/         # PrismaService (global)
│   │   └── prisma/
│   │       └── schema.prisma
│   └── mobile/                 # React + Capacitor mobile app
│       ├── src/
│       │   ├── pages/          # Dashboard, Analytics, Words, Settings
│       │   ├── services/       # API clients, audio pipeline, sync
│       │   ├── workers/        # VAD, Speaker ID, Whisper web workers
│       │   ├── plugins/        # Capacitor AudioCapture plugin bridge
│       │   └── config.ts       # Centralized API_BASE + env
│       └── android/            # Native Android project
├── packages/
│   └── shared/                 # Shared TypeScript types (DTOs)
├── docs/
│   ├── plans/                  # Implementation plans (Part 1 + Part 2)
│   └── solutions/              # Compound knowledge base
├── todos/                      # Code review findings (18 resolved)
├── turbo.json                  # Turborepo pipeline config
└── tsconfig.base.json          # Shared TS config (strictest settings)
```

---

## Security

- **Branch protection:** `main` requires PR + approval — no direct pushes
- **Secrets:** Never committed; validated at startup via Joi schema
- **Auth:** JWT access tokens (15m) + refresh token rotation with family-based reuse detection
- **Rate limiting:** Global 60 req/min; auth endpoints 5 req/min
- **Admin isolation:** AdminGuard fails closed — no `@Roles()` = `ForbiddenException`
- **API docs:** Swagger only available in non-production environments
- **Queue UI:** BullBoard only available in non-production environments
- **Body limits:** 100KB global, 1MB for event ingest only
- **Input validation:** `ParseUUIDPipe` on all `:id` params; global `ValidationPipe` with whitelist
- **Public repo safe:** No secrets in code, `.env` gitignored, `compound-engineering.local.md` gitignored

See [`compound-engineering.local.md`](compound-engineering.local.md) for full security constraints (excluded from git).

---

## License

GNU General Public License v2.0 — see [LICENSE](LICENSE).

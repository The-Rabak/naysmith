---
status: pending
priority: p1
issue_id: "001"
tags: [code-review, correctness, queue, events]
dependencies: []
---

# WordEventProcessor Job Shape Mismatch — Runtime Crash

## Problem Statement
`EventsService.ingest()` enqueues individual flat events via `addBulk()`, but `WordEventProcessor.process()` destructures `{ events }` (an array). The `events` property is `undefined` on every job, causing `TypeError: events is not iterable`. **Every ingested word event silently crashes the processor and is lost.**

## Findings
- `events.service.ts:55-68` — enqueues per-event jobs: `{ id, wordConfigId, deviceId, confidence, detectedAt, userId }`
- `word-event.processor.ts:8-12` — expects `WordEventJob { userId, deviceId, events: WordEventPayload[] }`
- Jobs exhaust 4 retries then land in failed queue. Zero events are persisted.
- Found by: rabak-nest-reviewer, rabak-typescript-reviewer, architecture-strategist, performance-oracle (all 4 agents)

## Proposed Solutions

### Option 1: Align processor to single-event shape (Recommended)
**Approach:** Change `WordEventJob` interface to match the flat event data the service actually sends.
```typescript
interface WordEventJobData {
  id: string; userId: string; deviceId: string;
  wordConfigId: string; confidence: number; detectedAt: string;
}
async process(job: Job<WordEventJobData>): Promise<void> {
  const { id, userId, deviceId, wordConfigId, confidence, detectedAt } = job.data;
  await this.prisma.wordEvent.upsert({
    where: { id },
    create: { id, userId, deviceId, wordConfigId, confidence, detectedAt: new Date(detectedAt) },
    update: {},
  });
}
```
**Pros:** Minimal change, preserves per-event job isolation, keeps idempotent upsert via `jobId: event.id`
**Cons:** Still 1 BullMQ job per event (higher Redis overhead)
**Effort:** 30 min  |  **Risk:** Low

### Option 2: Batch events in service, keep processor batch shape
**Approach:** Change `EventsService` to push a single batched job with all valid events.
**Pros:** Fewer BullMQ jobs, matches processor's current expectation
**Cons:** Loses per-event idempotency via `jobId`; must handle partial failures in processor
**Effort:** 1 hour  |  **Risk:** Medium

## Technical Details
**Affected files:**
- `apps/api/src/queue/processors/word-event.processor.ts` — fix interface + process method
- `apps/api/src/events/events.service.ts` — (only if Option 2)
- `packages/shared/src/api/events.dto.ts` — `WordEventPayload` type reference

## Acceptance Criteria
- [ ] Ingested events are persisted to `word_events` table
- [ ] Processor does not crash on valid job data
- [ ] Duplicate events (same UUID) are idempotently handled
- [ ] Build passes (`npm run build`)

## Work Log
### 2026-03-03 - Code Review Discovery
**By:** Claude Code (workflows-review)
**Actions:** Identified shape mismatch across 4 independent review agents. All flagged this as #1 priority.

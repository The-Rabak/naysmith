import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { WordsService } from '../words/words.service';
import { QUEUES, JOBS } from '../queue/queue.constants';
import type { IngestEventDto, IngestEventsBatchDto } from './dto/ingest-events.dto';

export interface IngestResult {
  accepted: string[];
  rejected: string[];
  duplicates: string[];
}

@Injectable()
export class EventsService {
  constructor(
    @InjectQueue(QUEUES.WORD_EVENTS) private readonly wordEventsQueue: Queue,
    private readonly wordsService: WordsService,
    private readonly prisma: PrismaService,
  ) {}

  async ingest(userId: string, dto: IngestEventsBatchDto): Promise<IngestResult> {
    const { events } = dto;

    // Validate wordConfigId ownership
    const userWords = await this.wordsService.findAll(userId);
    const validWordIds = new Set(userWords.map(w => w.id));

    // Idempotency: find already-persisted event IDs
    const eventIds = events.map(e => e.id);
    const existingRows = await this.prisma.wordEvent.findMany({
      where: { id: { in: eventIds } },
      select: { id: true },
    });
    const duplicateSet = new Set(existingRows.map(e => e.id));

    const accepted: string[] = [];
    const rejected: string[] = [];
    const duplicates: string[] = [];
    const validEvents: IngestEventDto[] = [];

    for (const event of events) {
      if (duplicateSet.has(event.id)) {
        duplicates.push(event.id);
      } else if (!validWordIds.has(event.wordConfigId)) {
        rejected.push(event.id);
      } else {
        accepted.push(event.id);
        validEvents.push(event);
      }
    }

    if (validEvents.length > 0) {
      await this.wordEventsQueue.addBulk(
        validEvents.map(event => ({
          name: JOBS.PROCESS_WORD_EVENT,
          data: {
            id: event.id,
            wordConfigId: event.wordConfigId,
            deviceId: event.deviceId,
            confidence: event.confidence,
            detectedAt: event.detectedAt,
            userId,
          },
          opts: { jobId: event.id },
        })),
      );
    }

    return { accepted, rejected, duplicates };
  }
}

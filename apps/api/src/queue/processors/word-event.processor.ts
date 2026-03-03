import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { QUEUES } from '../queue.constants';
import type { WordEventPayload } from '@naysmith/shared';

export interface WordEventJob {
  userId: string;
  deviceId: string;
  events: WordEventPayload[];
}

@Processor(QUEUES.WORD_EVENTS)
export class WordEventProcessor extends WorkerHost {
  private readonly logger = new Logger(WordEventProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<WordEventJob>): Promise<void> {
    const { userId, deviceId, events } = job.data;
    this.logger.debug(`Processing ${events.length} events for user ${userId}`);

    for (const event of events) {
      try {
        await this.prisma.wordEvent.upsert({
          where: { id: event.id },
          create: {
            id: event.id,
            userId,
            deviceId,
            wordConfigId: event.wordConfigId,
            confidence: event.confidence,
            detectedAt: new Date(event.detectedAt),
          },
          update: {}, // Idempotent: no-op if already exists
        });
      } catch (error) {
        this.logger.error(`Failed to process event ${event.id}:`, error);
        throw error; // Let BullMQ retry with backoff
      }
    }
  }
}

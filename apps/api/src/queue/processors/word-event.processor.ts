import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { QUEUES } from '../queue.constants';

export interface WordEventJobData {
  id: string;
  userId: string;
  deviceId: string;
  wordConfigId: string;
  confidence: number;
  detectedAt: string;
}

@Processor(QUEUES.WORD_EVENTS)
export class WordEventProcessor extends WorkerHost {
  private readonly logger = new Logger(WordEventProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<WordEventJobData>): Promise<void> {
    const { id, userId, deviceId, wordConfigId, confidence, detectedAt } = job.data;
    this.logger.debug(`Processing event ${id} for user ${userId}`);

    await this.prisma.wordEvent.upsert({
      where: { id },
      create: {
        id,
        userId,
        deviceId,
        wordConfigId,
        confidence,
        detectedAt: new Date(detectedAt),
      },
      update: {},
    });
  }
}

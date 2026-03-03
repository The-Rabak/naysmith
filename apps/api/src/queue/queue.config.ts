import { ConfigService } from '@nestjs/config';
import type { QueueOptions } from 'bullmq';

export const createWordEventQueueOptions = (configService: ConfigService): QueueOptions => ({
  connection: {
    url: configService.get<string>('REDIS_URL', 'redis://localhost:6379'),
  },
  defaultJobOptions: {
    attempts: 4,
    backoff: {
      type: 'exponential',
      delay: 3000,
    },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 500 },
  },
});

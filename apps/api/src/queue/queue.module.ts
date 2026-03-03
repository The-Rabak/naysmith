import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullBoardModule } from '@bull-board/nestjs';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { WordEventProcessor } from './processors/word-event.processor';
import { QUEUES } from './queue.constants';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        connection: {
          url: configService.get<string>('REDIS_URL', 'redis://localhost:6379'),
        },
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueue({
      name: QUEUES.WORD_EVENTS,
      defaultJobOptions: {
        attempts: 4,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 500 },
      },
    }),
    ...(process.env.NODE_ENV !== 'production'
      ? [
          BullBoardModule.forRoot({ route: '/admin/queues', adapter: ExpressAdapter }),
          BullBoardModule.forFeature({ name: QUEUES.WORD_EVENTS, adapter: BullMQAdapter }),
        ]
      : []),
  ],
  providers: [WordEventProcessor],
  exports: [BullModule],
})
export class QueueModule {}

import { Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { WordsModule } from '../words/words.module';
import { QueueModule } from '../queue/queue.module';

@Module({
  imports: [WordsModule, QueueModule],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}

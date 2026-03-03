import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AnalyticsService } from './analytics.service';
import { RollupService } from './rollup.service';
import { AnalyticsScheduler } from './analytics.scheduler';
import { AnalyticsController } from './analytics.controller';

@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, RollupService, AnalyticsScheduler],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { RollupService } from './rollup.service';

@Injectable()
export class AnalyticsScheduler {
  private readonly logger = new Logger(AnalyticsScheduler.name);

  constructor(
    private readonly rollup: RollupService,
    private readonly prisma: PrismaService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async runHourlyRollup(): Promise<void> {
    const now = new Date();
    const windowStart = new Date(now);
    windowStart.setMinutes(0, 0, 0);
    windowStart.setHours(windowStart.getHours() - 1);

    const activeUsers = await this.prisma.user.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });

    for (const user of activeUsers) {
      try {
        await this.rollup.computeHourly(user.id, windowStart);
      } catch (err) {
        this.logger.error(`Hourly rollup failed for user ${user.id}`, err);
      }
    }

    this.logger.log(`Hourly rollup complete for ${activeUsers.length} users`);
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { RollupService } from './rollup.service';

const BATCH_SIZE = 10;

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

    const activeUsers = await this.getActiveUsers();
    await this.processInBatches(activeUsers, (user) =>
      this.rollup.computeHourly(user.id, windowStart),
    );
    this.logger.log(`Hourly rollup complete for ${activeUsers.length} users`);
  }

  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async runDailyRollup(): Promise<void> {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const activeUsers = await this.getActiveUsers();
    await this.processInBatches(activeUsers, (user) =>
      this.rollup.computeDaily(user.id, yesterday),
    );
    this.logger.log(`Daily rollup complete for ${activeUsers.length} users`);
  }

  @Cron('0 2 * * 1') // Monday 2am
  async runWeeklyRollup(): Promise<void> {
    const lastMonday = new Date();
    lastMonday.setDate(lastMonday.getDate() - 7);
    lastMonday.setHours(0, 0, 0, 0);
    // Align to Monday
    lastMonday.setDate(lastMonday.getDate() - ((lastMonday.getDay() + 6) % 7));

    const activeUsers = await this.getActiveUsers();
    await this.processInBatches(activeUsers, (user) =>
      this.rollup.computeWeekly(user.id, lastMonday),
    );
    this.logger.log(`Weekly rollup complete for ${activeUsers.length} users`);
  }

  @Cron('0 3 1 * *') // 1st of month 3am
  async runMonthlyRollup(): Promise<void> {
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    lastMonth.setDate(1);
    lastMonth.setHours(0, 0, 0, 0);

    const activeUsers = await this.getActiveUsers();
    await this.processInBatches(activeUsers, (user) =>
      this.rollup.computeMonthly(user.id, lastMonth),
    );
    this.logger.log(`Monthly rollup complete for ${activeUsers.length} users`);
  }

  private async getActiveUsers(): Promise<{ id: string }[]> {
    return this.prisma.user.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });
  }

  private async processInBatches(
    users: { id: string }[],
    fn: (user: { id: string }) => Promise<void>,
  ): Promise<void> {
    for (let i = 0; i < users.length; i += BATCH_SIZE) {
      const batch = users.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((user) => fn(user)),
      );
      for (const [idx, result] of results.entries()) {
        if (result.status === 'rejected') {
          this.logger.error(
            `Rollup failed for user ${batch[idx]!.id}`,
            result.reason,
          );
        }
      }
    }
  }
}

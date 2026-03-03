import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type RollupSource =
  | { sourceTable: 'raw' }
  | { sourcePeriod: 'HOURLY' | 'DAILY' };

@Injectable()
export class RollupService {
  constructor(private readonly prisma: PrismaService) {}

  async computeHourly(userId: string, windowStart: Date): Promise<void> {
    const windowEnd = new Date(windowStart.getTime() + 60 * 60 * 1000);
    await this.computeRollup(userId, 'HOURLY', windowStart, windowEnd, {
      sourceTable: 'raw',
    });
  }

  async computeDaily(userId: string, date: Date): Promise<void> {
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    await this.computeRollup(userId, 'DAILY', dayStart, dayEnd, {
      sourcePeriod: 'HOURLY',
    });
  }

  async computeWeekly(userId: string, weekStart: Date): Promise<void> {
    const start = new Date(weekStart);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
    await this.computeRollup(userId, 'WEEKLY', start, end, {
      sourcePeriod: 'DAILY',
    });
  }

  async computeMonthly(userId: string, monthStart: Date): Promise<void> {
    const start = new Date(monthStart);
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setMonth(end.getMonth() + 1);
    await this.computeRollup(userId, 'MONTHLY', start, end, {
      sourcePeriod: 'DAILY',
    });
  }

  private async computeRollup(
    userId: string,
    period: 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY',
    windowStart: Date,
    windowEnd: Date,
    source: RollupSource,
  ): Promise<void> {
    let groups: { wordConfigId: string; count: number; avgConfidence: number }[];
    let total: number;

    if ('sourceTable' in source) {
      const raw = await this.prisma.wordEvent.groupBy({
        by: ['wordConfigId'],
        where: { userId, detectedAt: { gte: windowStart, lt: windowEnd } },
        _count: { id: true },
        _avg: { confidence: true },
      });
      groups = raw.map((g) => ({
        wordConfigId: g.wordConfigId,
        count: g._count.id,
        avgConfidence: g._avg.confidence ?? 0,
      }));
      total = groups.reduce((sum, g) => sum + g.count, 0);
    } else {
      const rollups = await this.prisma.analyticsRollup.groupBy({
        by: ['wordConfigId'],
        where: {
          userId,
          period: source.sourcePeriod,
          periodStart: { gte: windowStart, lt: windowEnd },
          wordConfigId: { not: null },
        },
        _sum: { count: true },
        _avg: { avgConfidence: true },
      });
      groups = rollups.map((g) => ({
        wordConfigId: g.wordConfigId!,
        count: g._sum.count ?? 0,
        avgConfidence: g._avg.avgConfidence ?? 0,
      }));

      const totalRow = await this.prisma.analyticsRollup.aggregate({
        where: {
          userId,
          period: source.sourcePeriod,
          periodStart: { gte: windowStart, lt: windowEnd },
          wordConfigId: null,
        },
        _sum: { count: true },
      });
      total = totalRow._sum.count ?? 0;
    }

    await this.prisma.$transaction([
      ...groups.map((g) =>
        this.prisma.analyticsRollup.upsert({
          where: {
            userId_wordConfigId_period_periodStart: {
              userId,
              wordConfigId: g.wordConfigId,
              period,
              periodStart: windowStart,
            },
          },
          create: {
            userId,
            wordConfigId: g.wordConfigId,
            period,
            periodStart: windowStart,
            count: g.count,
            avgConfidence: g.avgConfidence,
          },
          update: {
            count: g.count,
            avgConfidence: g.avgConfidence,
          },
        }),
      ),
    ]);

    if (total > 0) {
      const updated = await this.prisma.analyticsRollup.updateMany({
        where: { userId, wordConfigId: null, period, periodStart: windowStart },
        data: { count: total },
      });
      if (updated.count === 0) {
        await this.prisma.analyticsRollup.create({
          data: { userId, wordConfigId: null, period, periodStart: windowStart, count: total, avgConfidence: 0 },
        });
      }
    }
  }
}

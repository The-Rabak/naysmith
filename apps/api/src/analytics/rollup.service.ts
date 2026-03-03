import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RollupService {
  constructor(private readonly prisma: PrismaService) {}

  async computeHourly(userId: string, windowStart: Date): Promise<void> {
    const windowEnd = new Date(windowStart.getTime() + 60 * 60 * 1000);

    const groups = await this.prisma.wordEvent.groupBy({
      by: ['wordConfigId'],
      where: { userId, detectedAt: { gte: windowStart, lt: windowEnd } },
      _count: { id: true },
      _avg: { confidence: true },
    });

    for (const group of groups) {
      await this.prisma.analyticsRollup.upsert({
        where: {
          userId_wordConfigId_period_periodStart: {
            userId,
            wordConfigId: group.wordConfigId,
            period: 'HOURLY',
            periodStart: windowStart,
          },
        },
        create: {
          userId,
          wordConfigId: group.wordConfigId,
          period: 'HOURLY',
          periodStart: windowStart,
          count: group._count.id,
          avgConfidence: group._avg.confidence ?? 0,
        },
        update: {
          count: group._count.id,
          avgConfidence: group._avg.confidence ?? 0,
        },
      });
    }

    const total = groups.reduce((sum, g) => sum + g._count.id, 0);
    if (total > 0) {
      const updated = await this.prisma.analyticsRollup.updateMany({
        where: { userId, wordConfigId: null, period: 'HOURLY', periodStart: windowStart },
        data: { count: total },
      });
      if (updated.count === 0) {
        await this.prisma.analyticsRollup.create({
          data: { userId, wordConfigId: null, period: 'HOURLY', periodStart: windowStart, count: total, avgConfidence: 0 },
        });
      }
    }
  }

  async computeDaily(userId: string, date: Date): Promise<void> {
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const hourlyRollups = await this.prisma.analyticsRollup.groupBy({
      by: ['wordConfigId'],
      where: {
        userId,
        period: 'HOURLY',
        periodStart: { gte: dayStart, lt: dayEnd },
        wordConfigId: { not: null },
      },
      _sum: { count: true },
      _avg: { avgConfidence: true },
    });

    for (const group of hourlyRollups) {
      await this.prisma.analyticsRollup.upsert({
        where: {
          userId_wordConfigId_period_periodStart: {
            userId,
            wordConfigId: group.wordConfigId!,
            period: 'DAILY',
            periodStart: dayStart,
          },
        },
        create: {
          userId,
          wordConfigId: group.wordConfigId,
          period: 'DAILY',
          periodStart: dayStart,
          count: group._sum.count ?? 0,
          avgConfidence: group._avg.avgConfidence ?? 0,
        },
        update: {
          count: group._sum.count ?? 0,
          avgConfidence: group._avg.avgConfidence ?? 0,
        },
      });
    }

    const totalRow = await this.prisma.analyticsRollup.aggregate({
      where: {
        userId,
        period: 'HOURLY',
        periodStart: { gte: dayStart, lt: dayEnd },
        wordConfigId: null,
      },
      _sum: { count: true },
    });

    const total = totalRow._sum.count ?? 0;
    if (total > 0) {
      const updated = await this.prisma.analyticsRollup.updateMany({
        where: { userId, wordConfigId: null, period: 'DAILY', periodStart: dayStart },
        data: { count: total },
      });
      if (updated.count === 0) {
        await this.prisma.analyticsRollup.create({
          data: { userId, wordConfigId: null, period: 'DAILY', periodStart: dayStart, count: total, avgConfidence: 0 },
        });
      }
    }
  }

  async computeWeekly(userId: string, weekStart: Date): Promise<void> {
    const start = new Date(weekStart);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);

    const dailyRollups = await this.prisma.analyticsRollup.groupBy({
      by: ['wordConfigId'],
      where: {
        userId,
        period: 'DAILY',
        periodStart: { gte: start, lt: end },
        wordConfigId: { not: null },
      },
      _sum: { count: true },
      _avg: { avgConfidence: true },
    });

    for (const group of dailyRollups) {
      await this.prisma.analyticsRollup.upsert({
        where: {
          userId_wordConfigId_period_periodStart: {
            userId,
            wordConfigId: group.wordConfigId!,
            period: 'WEEKLY',
            periodStart: start,
          },
        },
        create: {
          userId,
          wordConfigId: group.wordConfigId,
          period: 'WEEKLY',
          periodStart: start,
          count: group._sum.count ?? 0,
          avgConfidence: group._avg.avgConfidence ?? 0,
        },
        update: {
          count: group._sum.count ?? 0,
          avgConfidence: group._avg.avgConfidence ?? 0,
        },
      });
    }

    const totalRow = await this.prisma.analyticsRollup.aggregate({
      where: {
        userId,
        period: 'DAILY',
        periodStart: { gte: start, lt: end },
        wordConfigId: null,
      },
      _sum: { count: true },
    });

    const total = totalRow._sum.count ?? 0;
    if (total > 0) {
      const updated = await this.prisma.analyticsRollup.updateMany({
        where: { userId, wordConfigId: null, period: 'WEEKLY', periodStart: start },
        data: { count: total },
      });
      if (updated.count === 0) {
        await this.prisma.analyticsRollup.create({
          data: { userId, wordConfigId: null, period: 'WEEKLY', periodStart: start, count: total, avgConfidence: 0 },
        });
      }
    }
  }

  async computeMonthly(userId: string, monthStart: Date): Promise<void> {
    const start = new Date(monthStart);
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setMonth(end.getMonth() + 1);

    const dailyRollups = await this.prisma.analyticsRollup.groupBy({
      by: ['wordConfigId'],
      where: {
        userId,
        period: 'DAILY',
        periodStart: { gte: start, lt: end },
        wordConfigId: { not: null },
      },
      _sum: { count: true },
      _avg: { avgConfidence: true },
    });

    for (const group of dailyRollups) {
      await this.prisma.analyticsRollup.upsert({
        where: {
          userId_wordConfigId_period_periodStart: {
            userId,
            wordConfigId: group.wordConfigId!,
            period: 'MONTHLY',
            periodStart: start,
          },
        },
        create: {
          userId,
          wordConfigId: group.wordConfigId,
          period: 'MONTHLY',
          periodStart: start,
          count: group._sum.count ?? 0,
          avgConfidence: group._avg.avgConfidence ?? 0,
        },
        update: {
          count: group._sum.count ?? 0,
          avgConfidence: group._avg.avgConfidence ?? 0,
        },
      });
    }

    const totalRow = await this.prisma.analyticsRollup.aggregate({
      where: {
        userId,
        period: 'DAILY',
        periodStart: { gte: start, lt: end },
        wordConfigId: null,
      },
      _sum: { count: true },
    });

    const total = totalRow._sum.count ?? 0;
    if (total > 0) {
      const updated = await this.prisma.analyticsRollup.updateMany({
        where: { userId, wordConfigId: null, period: 'MONTHLY', periodStart: start },
        data: { count: total },
      });
      if (updated.count === 0) {
        await this.prisma.analyticsRollup.create({
          data: { userId, wordConfigId: null, period: 'MONTHLY', periodStart: start, count: total, avgConfidence: 0 },
        });
      }
    }
  }
}

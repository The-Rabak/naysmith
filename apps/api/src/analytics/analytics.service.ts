import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(userId: string) {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);
    const weekAgo = new Date(todayStart);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const [todayCount, yesterdayCount, weekEvents] = await Promise.all([
      this.prisma.wordEvent.count({ where: { userId, detectedAt: { gte: todayStart } } }),
      this.prisma.wordEvent.count({ where: { userId, detectedAt: { gte: yesterdayStart, lt: todayStart } } }),
      this.prisma.wordEvent.count({ where: { userId, detectedAt: { gte: weekAgo } } }),
    ]);

    return {
      todayCount,
      yesterdayCount,
      weeklyAverage: Math.round(weekEvents / 7),
      trend: todayCount - yesterdayCount,
    };
  }

  async getTrend(userId: string, from: Date, to: Date, granularity: 'daily' | 'weekly' | 'monthly') {
    const period = granularity.toUpperCase() as 'DAILY' | 'WEEKLY' | 'MONTHLY';
    return this.prisma.analyticsRollup.findMany({
      where: { userId, wordConfigId: null, period, periodStart: { gte: from, lte: to } },
      orderBy: { periodStart: 'asc' },
      select: { periodStart: true, count: true },
    });
  }

  async getWordBreakdown(userId: string, from: Date, to: Date) {
    return this.prisma.analyticsRollup.groupBy({
      by: ['wordConfigId'],
      where: {
        userId,
        period: 'DAILY',
        periodStart: { gte: from, lte: to },
        wordConfigId: { not: null },
      },
      _sum: { count: true },
      orderBy: { _sum: { count: 'desc' } },
    });
  }

  async getTimeOfDay(userId: string, from: Date, to: Date) {
    const rows = await this.prisma.$queryRaw<{ hour: number; count: bigint }[]>`
      SELECT EXTRACT(HOUR FROM detected_at)::int AS hour, COUNT(*) AS count
      FROM word_events
      WHERE user_id = ${userId}::uuid
        AND detected_at >= ${from}
        AND detected_at <= ${to}
      GROUP BY 1
      ORDER BY 1
    `;
    const map = new Map(rows.map(r => [r.hour, Number(r.count)]));
    return Array.from({ length: 24 }, (_, h) => ({ hour: h, count: map.get(h) ?? 0 }));
  }
}

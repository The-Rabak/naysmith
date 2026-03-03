import type { RollupPeriod, TimeOfDayBucket } from '../domain/analytics';

export interface AnalyticsSummaryResponse {
  todayCount: number;
  yesterdayCount: number;
  weeklyAverage: number;
  changeFromYesterday: number; // percentage
}

export interface AnalyticsTrendRequest {
  from: string; // ISO 8601 date
  to: string; // ISO 8601 date
  granularity: RollupPeriod;
}

export interface TrendDataPoint {
  date: string;
  count: number;
  byWord: Record<string, number>;
}

export interface AnalyticsTrendResponse {
  data: TrendDataPoint[];
  total: number;
  period: { from: string; to: string };
}

export interface WordBreakdownResponse {
  word: string;
  wordConfigId: string;
  count: number;
  percentage: number;
}

export interface TimeOfDayResponse {
  buckets: TimeOfDayBucket[];
  total: number;
}

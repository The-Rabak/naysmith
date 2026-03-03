export const RollupPeriod = {
  HOURLY: 'HOURLY',
  DAILY: 'DAILY',
  WEEKLY: 'WEEKLY',
  MONTHLY: 'MONTHLY',
} as const;
export type RollupPeriod = (typeof RollupPeriod)[keyof typeof RollupPeriod];

export interface AnalyticsRollup {
  id: string;
  userId: string;
  wordConfigId: string;
  period: RollupPeriod;
  periodStart: Date;
  count: number;
  avgConfidence: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TimeOfDayBucket {
  bucket: 'morning' | 'afternoon' | 'evening' | 'night';
  count: number;
}

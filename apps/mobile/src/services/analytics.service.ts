import { API_BASE } from '../config';
import { apiFetch } from './auth.service';

export interface AnalyticsSummary {
  todayCount: number;
  yesterdayCount: number;
  weeklyAverage: number;
  trend: number;
}

export interface TrendPoint {
  periodStart: string;
  count: number;
}

export interface WordBreakdownItem {
  wordConfigId: string | null;
  _sum: { count: number | null };
}

export interface TimeOfDayBucket {
  hour: number;
  count: number;
}

export async function fetchSummary(): Promise<AnalyticsSummary> {
  const res = await apiFetch(`${API_BASE}/api/v1/analytics/summary`);
  if (!res.ok) throw new Error('Failed to fetch summary');
  return res.json() as Promise<AnalyticsSummary>;
}

export async function fetchTrend(from: Date, to: Date, granularity: string): Promise<TrendPoint[]> {
  const params = new URLSearchParams({
    from: from.toISOString(),
    to: to.toISOString(),
    granularity,
  });
  const res = await apiFetch(`${API_BASE}/api/v1/analytics/trend?${params}`);
  if (!res.ok) throw new Error('Failed to fetch trend');
  return res.json() as Promise<TrendPoint[]>;
}

export async function fetchWordBreakdown(from: Date, to: Date): Promise<WordBreakdownItem[]> {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  const res = await apiFetch(`${API_BASE}/api/v1/analytics/words?${params}`);
  if (!res.ok) throw new Error('Failed to fetch word breakdown');
  return res.json() as Promise<WordBreakdownItem[]>;
}

export async function fetchTimeOfDay(from: Date, to: Date): Promise<TimeOfDayBucket[]> {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  const res = await apiFetch(`${API_BASE}/api/v1/analytics/time-of-day?${params}`);
  if (!res.ok) throw new Error('Failed to fetch time of day');
  return res.json() as Promise<TimeOfDayBucket[]>;
}

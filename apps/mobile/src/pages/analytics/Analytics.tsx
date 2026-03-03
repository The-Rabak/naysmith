import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import DateRangePicker, { type DateRange } from '../../components/DateRangePicker';
import TrendChart, { type TrendPoint } from '../../components/TrendChart';
import WordBreakdown, { type WordBreakdownItem } from '../../components/WordBreakdown';
import TimeOfDayChart, { type TimeOfDayPoint } from '../../components/TimeOfDayChart';
import {
  fetchSummary as fetchSummaryApi,
  fetchTrend as fetchTrendApi,
  fetchWordBreakdown,
  fetchTimeOfDay as fetchTimeOfDayApi,
  type AnalyticsSummary,
} from '../../services/analytics.service';

// ── Date helpers ─────────────────────────────────────────────────────────────

function rangeToFromDate(range: DateRange): Date {
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

function todayDate(): Date {
  return new Date();
}

// ── Skeleton ─────────────────────────────────────────────────────────────────

function ChartSkeleton({ height = 120 }: { height?: number }): React.JSX.Element {
  return (
    <div
      className="skeleton-pulse"
      style={{ height: `${height}px`, background: '#e2e8f0', borderRadius: '12px' }}
    />
  );
}

// ── Section card ─────────────────────────────────────────────────────────────

function Card({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div
      style={{
        background: '#fff',
        borderRadius: '16px',
        padding: '20px',
        boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: '0.8125rem',
          fontWeight: 600,
          color: '#64748b',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        {title}
      </p>
      {children}
    </div>
  );
}

// ── Summary row ──────────────────────────────────────────────────────────────

function SummaryCard({ data }: { data: AnalyticsSummary }): React.JSX.Element {
  const trendPositive = data.trend >= 0;
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '12px',
      }}
    >
      {[
        { label: 'Today', value: data.todayCount },
        { label: 'Yesterday', value: data.yesterdayCount },
        {
          label: 'Weekly Avg',
          value: data.weeklyAverage % 1 === 0
            ? data.weeklyAverage
            : data.weeklyAverage.toFixed(1),
        },
        {
          label: 'Trend',
          value: `${trendPositive ? '+' : ''}${data.trend.toFixed(1)}%`,
          accent: trendPositive ? '#10b981' : '#ef4444',
        },
      ].map(stat => (
        <div
          key={stat.label}
          style={{
            background: '#f8fafc',
            borderRadius: '12px',
            padding: '16px',
            textAlign: 'center',
          }}
        >
          <p style={{ margin: '0 0 4px', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 500 }}>
            {stat.label}
          </p>
          <p
            style={{
              margin: 0,
              fontSize: '1.5rem',
              fontWeight: 700,
              color: stat.accent ?? '#1e293b',
            }}
          >
            {stat.value}
          </p>
        </div>
      ))}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function Analytics(): React.JSX.Element {
  const [range, setRange] = useState<DateRange>('7d');

  const from = rangeToFromDate(range);
  const to = todayDate();
  const fromISO = from.toISOString().slice(0, 10);
  const toISO = to.toISOString().slice(0, 10);

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => fetchSummaryApi().catch(() => null),
  });

  const { data: trend, isLoading: trendLoading } = useQuery({
    queryKey: ['analytics', 'trend', fromISO, toISO],
    queryFn: () => fetchTrendApi(from, to, 'daily').catch(() => [] as TrendPoint[]),
  });

  const { data: words, isLoading: wordsLoading } = useQuery({
    queryKey: ['analytics', 'words', fromISO, toISO],
    queryFn: () => fetchWordBreakdown(from, to).catch(() => [] as WordBreakdownItem[]),
  });

  const { data: timeOfDay, isLoading: timeOfDayLoading } = useQuery({
    queryKey: ['analytics', 'time-of-day', fromISO, toISO],
    queryFn: () => fetchTimeOfDayApi(from, to).catch(() => [] as TimeOfDayPoint[]),
  });

  return (
    <div
      style={{
        padding: '24px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        minHeight: '100%',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: '#1e293b' }}>
          Analytics
        </h1>
      </div>

      {/* Date range picker */}
      <DateRangePicker value={range} onChange={setRange} />

      {/* Summary */}
      <Card title="Summary">
        {summaryLoading ? (
          <ChartSkeleton height={100} />
        ) : summary ? (
          <SummaryCard data={summary} />
        ) : (
          <p style={{ margin: 0, textAlign: 'center', color: '#94a3b8', fontSize: '0.875rem' }}>
            No summary data available
          </p>
        )}
      </Card>

      {/* Trend chart */}
      <Card title={`Trend · ${range}`}>
        {trendLoading ? (
          <ChartSkeleton height={120} />
        ) : (
          <TrendChart data={trend ?? []} />
        )}
      </Card>

      {/* Word breakdown */}
      <Card title="Word Breakdown">
        {wordsLoading ? (
          <ChartSkeleton height={120} />
        ) : (
          <WordBreakdown data={words ?? []} />
        )}
      </Card>

      {/* Time of day */}
      <Card title="Time of Day">
        {timeOfDayLoading ? (
          <ChartSkeleton height={80} />
        ) : (
          <TimeOfDayChart data={timeOfDay ?? []} />
        )}
      </Card>
    </div>
  );
}

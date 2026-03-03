import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../services/auth.service';
import TodayCount from '../../components/TodayCount';
import TrendSparkline from '../../components/TrendSparkline';
import QuickStats from '../../components/QuickStats';
import StatusBadge from '../../components/StatusBadge';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

interface AnalyticsSummary {
  today: number;
  yesterday: number;
  weeklyAvg: number;
  trend: { date: string; count: number }[];
}

async function fetchAnalyticsSummary(): Promise<AnalyticsSummary | null> {
  try {
    const res = await apiFetch(`${API_BASE}/api/v1/analytics/summary`);
    if (!res.ok) return null;
    return res.json() as Promise<AnalyticsSummary>;
  } catch {
    return null;
  }
}

function Skeleton(): React.JSX.Element {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {([120, 80, 80] as const).map((h, i) => (
        <div
          key={i}
          className="skeleton-pulse"
          style={{
            height: `${h}px`,
            background: '#e2e8f0',
            borderRadius: '16px',
          }}
        />
      ))}
    </div>
  );
}

function EmptyState(): React.JSX.Element {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '64px 24px',
        gap: '12px',
      }}
    >
      <span style={{ fontSize: '3rem' }} role="img" aria-label="microphone">🎤</span>
      <p style={{ margin: 0, fontSize: '1.0625rem', fontWeight: 600, color: '#1e293b' }}>
        No data yet
      </p>
      <p style={{ margin: 0, fontSize: '0.875rem', color: '#64748b', textAlign: 'center' }}>
        No data — start listening!
      </p>
    </div>
  );
}

export default function Dashboard(): React.JSX.Element {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: fetchAnalyticsSummary,
    retry: 1,
    staleTime: 30_000,
  });

  const vsYesterday =
    data && data.yesterday > 0
      ? Math.round(((data.today - data.yesterday) / data.yesterday) * 100)
      : 0;

  return (
    <div style={{ padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: '16px', minHeight: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: '#1e293b' }}>
          Naysmith
        </h1>
        <StatusBadge status="active" />
      </div>

      {isLoading && <Skeleton />}

      {!isLoading && !data && <EmptyState />}

      {!isLoading && data && (
        <>
          <TodayCount count={data.today} />
          {data.trend.length > 0 && <TrendSparkline data={data.trend} />}
          <QuickStats vsYesterday={vsYesterday} weeklyAvg={data.weeklyAvg} />
        </>
      )}
    </div>
  );
}

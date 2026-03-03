import React from 'react';

export interface TimeOfDayPoint {
  hour: number;
  count: number;
}

interface TimeOfDayChartProps {
  data: TimeOfDayPoint[];
}

function padHours(data: TimeOfDayPoint[]): TimeOfDayPoint[] {
  const map = new Map(data.map(d => [d.hour, d.count]));
  return Array.from({ length: 24 }, (_, h) => ({ hour: h, count: map.get(h) ?? 0 }));
}

function hourLabel(h: number): string {
  if (h === 0) return '12a';
  if (h === 12) return '12p';
  return h < 12 ? `${h}a` : `${h - 12}p`;
}

export default function TimeOfDayChart({ data }: TimeOfDayChartProps): React.JSX.Element {
  const full = padHours(data);
  const max = Math.max(...full.map(d => d.count), 1);
  const hasData = full.some(d => d.count > 0);

  if (!hasData) {
    return (
      <div style={{ textAlign: 'center', padding: '24px', color: '#94a3b8', fontSize: '0.875rem' }}>
        No data for this period
      </div>
    );
  }

  // Show tick labels only at 0, 6, 12, 18
  const tickHours = new Set([0, 6, 12, 18]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: '64px' }}>
        {full.map(d => (
          <div
            key={d.hour}
            title={`${hourLabel(d.hour)}: ${d.count}`}
            style={{
              flex: 1,
              height: `${Math.max((d.count / max) * 100, d.count > 0 ? 4 : 0)}%`,
              background: d.count > 0 ? '#4F46E5' : '#e2e8f0',
              borderRadius: '2px 2px 0 0',
              minHeight: d.count > 0 ? '4px' : '2px',
            }}
          />
        ))}
      </div>
      {/* Tick labels */}
      <div style={{ display: 'flex', position: 'relative', height: '16px' }}>
        {full.map(d => (
          <div key={d.hour} style={{ flex: 1, textAlign: 'center' }}>
            {tickHours.has(d.hour) && (
              <span style={{ fontSize: '0.625rem', color: '#94a3b8' }}>{hourLabel(d.hour)}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

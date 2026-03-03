import React from 'react';

export interface TrendPoint {
  periodStart: string;
  count: number;
}

interface TrendChartProps {
  data: TrendPoint[];
}

export default function TrendChart({ data }: TrendChartProps): React.JSX.Element {
  if (!data.length) {
    return (
      <div style={{ textAlign: 'center', padding: '24px', color: '#94a3b8', fontSize: '0.875rem' }}>
        No data for this period
      </div>
    );
  }

  const w = 320;
  const h = 120;
  const pad = 12;
  const max = Math.max(...data.map(d => d.count), 1);

  const pts = data
    .map((d, i) => {
      const x = pad + (i / Math.max(data.length - 1, 1)) * (w - 2 * pad);
      const y = h - pad - (d.count / max) * (h - 2 * pad);
      return `${x},${y}`;
    })
    .join(' ');

  // Build area fill path
  const pointsArr = data.map((d, i) => ({
    x: pad + (i / Math.max(data.length - 1, 1)) * (w - 2 * pad),
    y: h - pad - (d.count / max) * (h - 2 * pad),
  }));
  const first = pointsArr[0];
  const last = pointsArr[pointsArr.length - 1];
  const areaPath =
    pointsArr.length > 0 && first !== undefined && last !== undefined
      ? `M ${first.x},${h - pad} ` +
        pointsArr.map(p => `L ${p.x},${p.y}`).join(' ') +
        ` L ${last.x},${h - pad} Z`
      : '';

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#4F46E5" stopOpacity="0" />
        </linearGradient>
      </defs>
      {areaPath && <path d={areaPath} fill="url(#trendGrad)" />}
      <polyline fill="none" stroke="#4F46E5" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={pts} />
    </svg>
  );
}

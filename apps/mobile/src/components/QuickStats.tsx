import React from 'react';

interface QuickStatsProps {
  vsYesterday: number;
  weeklyAvg: number;
}

export default function QuickStats({ vsYesterday, weeklyAvg }: QuickStatsProps): React.JSX.Element {
  const isPositive = vsYesterday >= 0;
  return (
    <div
      style={{
        background: '#fff',
        borderRadius: '16px',
        padding: '20px 24px',
        boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
        display: 'flex',
        gap: '16px',
      }}
    >
      <div style={{ flex: 1, textAlign: 'center' }}>
        <p style={{ margin: '0 0 4px', fontSize: '0.8125rem', color: '#64748b' }}>vs yesterday</p>
        <p
          style={{
            margin: 0,
            fontSize: '1.5rem',
            fontWeight: 700,
            color: isPositive ? '#15803d' : '#dc2626',
          }}
        >
          {isPositive ? '+' : ''}
          {vsYesterday}%
        </p>
      </div>
      <div style={{ width: '1px', background: '#e2e8f0', flexShrink: 0 }} />
      <div style={{ flex: 1, textAlign: 'center' }}>
        <p style={{ margin: '0 0 4px', fontSize: '0.8125rem', color: '#64748b' }}>weekly avg</p>
        <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: '#1e293b' }}>
          {Math.round(weeklyAvg)}
        </p>
      </div>
    </div>
  );
}

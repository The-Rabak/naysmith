import React from 'react';

interface TodayCountProps {
  count: number;
}

export default function TodayCount({ count }: TodayCountProps): React.JSX.Element {
  return (
    <div
      style={{
        background: '#fff',
        borderRadius: '16px',
        padding: '32px 24px',
        boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
        textAlign: 'center',
      }}
    >
      <p style={{ margin: '0 0 8px', fontSize: '0.875rem', color: '#64748b', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Today
      </p>
      <p style={{ margin: 0, fontSize: '4rem', fontWeight: 700, color: '#4F46E5', lineHeight: 1 }}>
        {count}
      </p>
      <p style={{ margin: '8px 0 0', fontSize: '0.9375rem', color: '#64748b' }}>
        times today
      </p>
    </div>
  );
}

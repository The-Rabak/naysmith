import React from 'react';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';

interface TrendDataPoint {
  date: string;
  count: number;
}

interface TrendSparklineProps {
  data: TrendDataPoint[];
}

export default function TrendSparkline({ data }: TrendSparklineProps): React.JSX.Element {
  return (
    <div
      style={{
        background: '#fff',
        borderRadius: '16px',
        padding: '20px 24px',
        boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
      }}
    >
      <p style={{ margin: '0 0 12px', fontSize: '0.875rem', color: '#64748b', fontWeight: 500 }}>
        Last 7 days
      </p>
      <ResponsiveContainer width="100%" height={40}>
        <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 2 }}>
          <Area
            type="monotone"
            dataKey="count"
            stroke="#4F46E5"
            fill="#EEF2FF"
            strokeWidth={2}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

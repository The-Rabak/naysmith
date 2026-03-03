import React from 'react';

export interface WordBreakdownItem {
  wordConfigId: string | null;
  _sum: { count: number | null };
}

interface WordBreakdownProps {
  data: WordBreakdownItem[];
}

function labelFor(id: string | null): string {
  if (!id) return 'All';
  return id.length > 8 ? `…${id.slice(-6)}` : id;
}

export default function WordBreakdown({ data }: WordBreakdownProps): React.JSX.Element {
  if (!data.length) {
    return (
      <div style={{ textAlign: 'center', padding: '24px', color: '#94a3b8', fontSize: '0.875rem' }}>
        No data for this period
      </div>
    );
  }

  const max = Math.max(...data.map(d => d._sum.count ?? 0), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {data.map(item => {
        const count = item._sum.count ?? 0;
        return (
          <div key={item.wordConfigId ?? '__all__'} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span
              style={{
                minWidth: '52px',
                fontSize: '0.8125rem',
                color: '#475569',
                fontWeight: 500,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {labelFor(item.wordConfigId)}
            </span>
            <div
              style={{
                flex: 1,
                height: '24px',
                background: '#e2e8f0',
                borderRadius: '4px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${(count / max) * 100}%`,
                  height: '100%',
                  background: '#4F46E5',
                  borderRadius: '4px',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
            <span style={{ minWidth: '32px', fontSize: '0.875rem', color: '#64748b', textAlign: 'right' }}>
              {count}
            </span>
          </div>
        );
      })}
    </div>
  );
}

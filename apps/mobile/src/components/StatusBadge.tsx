import React from 'react';

interface StatusBadgeProps {
  status: 'active' | 'paused';
}

export default function StatusBadge({ status }: StatusBadgeProps): React.JSX.Element {
  const isActive = status === 'active';
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 14px',
        borderRadius: '999px',
        background: isActive ? '#dcfce7' : '#f1f5f9',
        color: isActive ? '#15803d' : '#64748b',
        fontSize: '0.8125rem',
        fontWeight: 500,
        minHeight: '44px',
      }}
    >
      <span
        style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          background: isActive ? '#22c55e' : '#94a3b8',
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
      {isActive ? 'Listening' : 'Paused'}
    </div>
  );
}

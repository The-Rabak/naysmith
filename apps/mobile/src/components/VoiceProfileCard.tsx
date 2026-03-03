import React from 'react';
import type { Device } from '../services/user.service';

interface Props {
  devices: Device[];
  isLoading: boolean;
}

function StatusBadge({ status }: { status: Device['enrollmentStatus'] }): React.JSX.Element {
  const map: Record<Device['enrollmentStatus'], { color: string; bg: string; label: string }> = {
    NOT_ENROLLED: { color: '#64748b', bg: '#f1f5f9', label: 'Not enrolled' },
    ENROLLING:    { color: '#d97706', bg: '#fffbeb', label: 'Enrolling…'  },
    ENROLLED:     { color: '#059669', bg: '#ecfdf5', label: 'Voice enrolled' },
  };
  const c = map[status];
  return (
    <span
      style={{
        fontSize: '0.7rem',
        fontWeight: 600,
        color: c.color,
        background: c.bg,
        padding: '2px 8px',
        borderRadius: '9999px',
        flexShrink: 0,
      }}
    >
      {c.label}
    </span>
  );
}

const rowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  minHeight: '48px',
  gap: '12px',
  padding: '4px 0',
};

const dividerStyle: React.CSSProperties = {
  height: '1px',
  background: '#e2e8f0',
};

const enrollBtnStyle: React.CSSProperties = {
  fontSize: '0.8rem',
  padding: '6px 12px',
  borderRadius: '6px',
  border: '1px solid #e2e8f0',
  background: '#f8fafc',
  color: '#94a3b8',
  cursor: 'not-allowed',
};

export default function VoiceProfileCard({ devices, isLoading }: Props): React.JSX.Element {
  if (isLoading) {
    return (
      <div style={{ padding: '12px 0', color: '#94a3b8', fontSize: '0.875rem' }}>
        Loading devices…
      </div>
    );
  }

  if (devices.length === 0) {
    return (
      <div style={rowStyle}>
        <span style={{ fontSize: '1.2rem' }}>🎙️</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500, color: '#0f172a', marginBottom: 2 }}>Voice Profile</div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>No devices found</div>
        </div>
        <StatusBadge status="NOT_ENROLLED" />
      </div>
    );
  }

  return (
    <>
      {devices.map((device, i) => (
        <React.Fragment key={device.id}>
          {i > 0 && <div style={dividerStyle} />}
          <div style={rowStyle}>
            <span style={{ fontSize: '1.2rem' }}>🎙️</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 500, color: '#0f172a', marginBottom: 2 }}>{device.name}</div>
              {device.enrollmentStatus === 'ENROLLING' && (
                <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                  {device.enrollmentSamples} sample{device.enrollmentSamples !== 1 ? 's' : ''} recorded
                </div>
              )}
            </div>
            <StatusBadge status={device.enrollmentStatus} />
          </div>
          {device.enrollmentStatus === 'NOT_ENROLLED' && (
            <div style={{ paddingLeft: '44px', paddingBottom: '8px' }}>
              <button disabled style={enrollBtnStyle}>
                Enroll voice (coming in Part 2)
              </button>
            </div>
          )}
        </React.Fragment>
      ))}
    </>
  );
}

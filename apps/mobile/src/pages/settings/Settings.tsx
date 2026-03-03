import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { getMyProfile, getMyDevices } from '../../services/user.service';
import AccountSettings from '../../components/AccountSettings';
import VoiceProfileCard from '../../components/VoiceProfileCard';

const APP_VERSION = '0.1.0';

const pageStyle: React.CSSProperties = {
  maxWidth: '600px',
  margin: '0 auto',
  paddingBottom: '32px',
  background: '#f8fafc',
  minHeight: '100vh',
};

const headerStyle: React.CSSProperties = {
  padding: '20px 16px 12px',
  borderBottom: '1px solid #e2e8f0',
  background: '#fff',
};

const sectionStyle: React.CSSProperties = {
  marginTop: '20px',
  background: '#fff',
  borderTop: '1px solid #e2e8f0',
  borderBottom: '1px solid #e2e8f0',
};

const sectionHeaderStyle: React.CSSProperties = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: '#94a3b8',
  letterSpacing: '0.08em',
  padding: '10px 16px 4px',
  textTransform: 'uppercase',
};

const sectionBodyStyle: React.CSSProperties = {
  padding: '0 16px',
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  minHeight: '48px',
  gap: '12px',
};

export default function Settings(): React.JSX.Element {
  const { logout } = useAuth();
  const [listeningEnabled, setListeningEnabled] = useState(true);

  const profileQuery = useQuery({ queryKey: ['profile'], queryFn: getMyProfile });
  const devicesQuery = useQuery({ queryKey: ['devices'], queryFn: getMyDevices });

  return (
    <div style={pageStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
          Settings
        </h1>
      </div>

      {/* ACCOUNT */}
      <div style={sectionStyle}>
        <div style={sectionHeaderStyle}>Account</div>
        <div style={sectionBodyStyle}>
          {profileQuery.isLoading ? (
            <div style={{ padding: '16px 0', color: '#94a3b8', fontSize: '0.875rem' }}>
              Loading account…
            </div>
          ) : profileQuery.data ? (
            <AccountSettings profile={profileQuery.data} />
          ) : (
            <div style={{ padding: '16px 0', color: '#ef4444', fontSize: '0.875rem' }}>
              Failed to load account info
            </div>
          )}
        </div>
      </div>

      {/* VOICE PROFILE */}
      <div style={sectionStyle}>
        <div style={sectionHeaderStyle}>Voice Profile</div>
        <div style={sectionBodyStyle}>
          <VoiceProfileCard
            devices={devicesQuery.data ?? []}
            isLoading={devicesQuery.isLoading}
          />
        </div>
      </div>

      {/* PREFERENCES */}
      <div style={sectionStyle}>
        <div style={sectionHeaderStyle}>Preferences</div>
        <div style={sectionBodyStyle}>
          <div style={rowStyle}>
            <span style={{ fontSize: '1.2rem' }}>🎧</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 500, color: '#0f172a' }}>Listening mode</div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                Continuously listen for voice commands
              </div>
            </div>
            <label style={{ cursor: 'pointer', flexShrink: 0 }}>
              <input
                type="checkbox"
                checked={listeningEnabled}
                onChange={(e) => setListeningEnabled(e.target.checked)}
                style={{ display: 'none' }}
              />
              <span
                style={{
                  display: 'inline-block',
                  width: '44px',
                  height: '24px',
                  borderRadius: '12px',
                  background: listeningEnabled ? '#4F46E5' : '#cbd5e1',
                  position: 'relative',
                  transition: 'background 0.2s',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: '2px',
                    left: listeningEnabled ? '22px' : '2px',
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    background: '#fff',
                    transition: 'left 0.2s',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                  }}
                />
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* BATTERY MODE */}
      <div style={sectionStyle}>
        <div style={sectionHeaderStyle}>Battery Mode</div>
        <div style={sectionBodyStyle}>
          <div style={rowStyle}>
            <span style={{ fontSize: '1.2rem' }}>🔋</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 500, color: '#0f172a' }}>Smart battery optimization</div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                Coming in a future update (Phase 10)
              </div>
            </div>
            <span
              style={{
                fontSize: '0.7rem',
                color: '#cbd5e1',
                fontWeight: 600,
                background: '#f1f5f9',
                padding: '2px 8px',
                borderRadius: '9999px',
              }}
            >
              Soon
            </span>
          </div>
        </div>
      </div>

      {/* ABOUT */}
      <div style={sectionStyle}>
        <div style={sectionHeaderStyle}>About</div>
        <div style={sectionBodyStyle}>
          <div style={rowStyle}>
            <span style={{ fontSize: '1.2rem' }}>ℹ️</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 500, color: '#0f172a' }}>App version</div>
            </div>
            <span style={{ fontSize: '0.875rem', color: '#94a3b8' }}>v{APP_VERSION}</span>
          </div>
          <div style={{ height: '1px', background: '#e2e8f0' }} />
          <div style={{ padding: '12px 0 16px', fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.6 }}>
            Naysmith collects voice data solely for personalised recognition. Data is stored
            securely and never shared with third parties.
          </div>
        </div>
      </div>

      {/* SIGN OUT */}
      <div style={{ padding: '24px 16px 0' }}>
        <button
          onClick={() => { void logout(); }}
          style={{
            width: '100%',
            padding: '14px',
            borderRadius: '10px',
            border: '1px solid #fecaca',
            background: '#fff5f5',
            color: '#ef4444',
            fontWeight: 600,
            fontSize: '0.95rem',
            cursor: 'pointer',
          }}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

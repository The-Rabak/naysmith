import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateMyProfile } from '../services/user.service';
import type { UserProfile } from '../services/user.service';

interface Props {
  profile: UserProfile;
}

const rowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  minHeight: '48px',
  gap: '12px',
  padding: '4px 0',
};

const labelStyle: React.CSSProperties = {
  fontSize: '0.7rem',
  color: '#94a3b8',
  marginBottom: 2,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
};

const btnPrimary: React.CSSProperties = {
  padding: '6px 14px',
  borderRadius: '6px',
  border: 'none',
  background: '#4F46E5',
  color: '#fff',
  fontSize: '0.8rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const btnSecondary: React.CSSProperties = {
  padding: '6px 14px',
  borderRadius: '6px',
  border: '1px solid #e2e8f0',
  background: '#f8fafc',
  color: '#64748b',
  fontSize: '0.8rem',
  cursor: 'pointer',
};

export default function AccountSettings({ profile }: Props): React.JSX.Element {
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (newName: string) => updateMyProfile({ name: newName }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      setNameInput(updated.name);
      setEditing(false);
    },
  });

  const handleSave = (): void => {
    const trimmed = nameInput.trim();
    if (trimmed && trimmed !== profile.name) {
      mutation.mutate(trimmed);
    } else {
      setEditing(false);
    }
  };

  const handleCancel = (): void => {
    setEditing(false);
    setNameInput(profile.name);
  };

  return (
    <>
      <div style={rowStyle}>
        <span style={{ fontSize: '1.2rem' }}>👤</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={labelStyle}>Name</div>
          {editing ? (
            <input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
                if (e.key === 'Escape') handleCancel();
              }}
              style={{
                fontSize: '0.95rem',
                border: '1px solid #4F46E5',
                borderRadius: '6px',
                padding: '4px 8px',
                outline: 'none',
                width: '100%',
                boxSizing: 'border-box',
              }}
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
            />
          ) : (
            <div style={{ fontWeight: 500, color: '#0f172a' }}>{profile.name}</div>
          )}
        </div>
        {editing ? (
          <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
            <button onClick={handleSave} disabled={mutation.isPending} style={btnPrimary}>
              {mutation.isPending ? '…' : 'Save'}
            </button>
            <button onClick={handleCancel} style={btnSecondary}>
              Cancel
            </button>
          </div>
        ) : (
          <button onClick={() => { setEditing(true); }} style={btnSecondary}>
            Edit
          </button>
        )}
      </div>

      <div style={{ height: '1px', background: '#e2e8f0' }} />

      <div style={rowStyle}>
        <span style={{ fontSize: '1.2rem' }}>✉️</span>
        <div style={{ flex: 1 }}>
          <div style={labelStyle}>Email</div>
          <div style={{ fontWeight: 500, color: '#0f172a' }}>{profile.email}</div>
        </div>
      </div>
    </>
  );
}

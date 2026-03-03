import React, { useState } from 'react';
import type { Word } from '../services/words.service';

interface WordCardProps {
  word: Word;
  onToggle: (id: string, isActive: boolean) => void;
  onEdit: (word: Word) => void;
  onDelete: (id: string) => void;
}

const CATEGORY_COLORS: Record<
  'DISCIPLINE' | 'AFFIRMATION' | 'INSTRUCTION' | 'OTHER',
  { bg: string; text: string }
> = {
  DISCIPLINE: { bg: '#ede9fe', text: '#7c3aed' },
  AFFIRMATION: { bg: '#d1fae5', text: '#059669' },
  INSTRUCTION: { bg: '#dbeafe', text: '#2563eb' },
  OTHER: { bg: '#f1f5f9', text: '#64748b' },
};

const S: Record<
  | 'card'
  | 'topRow'
  | 'wordContent'
  | 'wordRow'
  | 'wordText'
  | 'phraseText'
  | 'toggle'
  | 'toggleThumb'
  | 'actionsRow'
  | 'actionBtn'
  | 'actionBtnDanger'
  | 'confirmRow'
  | 'confirmText'
  | 'confirmYes'
  | 'confirmNo',
  React.CSSProperties
> = {
  card: {
    backgroundColor: '#fff',
    borderRadius: '12px',
    padding: '16px',
    marginBottom: '12px',
    boxShadow: '0 1px 6px rgba(0,0,0,0.07)',
    border: '1px solid #e2e8f0',
  },
  topRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: '12px',
  },
  wordContent: {
    flex: 1,
    minWidth: 0,
  },
  wordRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '6px',
  },
  wordText: {
    fontWeight: 700,
    fontSize: '1.05rem',
    color: '#1e293b',
  },
  phraseText: {
    fontStyle: 'italic',
    color: '#64748b',
    fontSize: '0.875rem',
    margin: '4px 0 0',
  },
  toggle: {
    width: '44px',
    height: '24px',
    borderRadius: '12px',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    position: 'relative',
    flexShrink: 0,
    transition: 'background 0.2s',
  },
  toggleThumb: {
    position: 'absolute',
    top: '2px',
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    backgroundColor: '#fff',
    boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
    transition: 'transform 0.2s',
  },
  actionsRow: {
    display: 'flex',
    gap: '8px',
    marginTop: '12px',
    paddingTop: '12px',
    borderTop: '1px solid #f1f5f9',
  },
  actionBtn: {
    background: 'none',
    border: 'none',
    padding: '4px 8px',
    cursor: 'pointer',
    fontSize: '0.8rem',
    color: '#64748b',
    borderRadius: '6px',
  },
  actionBtnDanger: {
    background: 'none',
    border: 'none',
    padding: '4px 8px',
    cursor: 'pointer',
    fontSize: '0.8rem',
    color: '#ef4444',
    borderRadius: '6px',
  },
  confirmRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginTop: '12px',
    paddingTop: '12px',
    borderTop: '1px solid #f1f5f9',
    flexWrap: 'wrap',
  },
  confirmText: {
    fontSize: '0.875rem',
    color: '#64748b',
    flex: 1,
  },
  confirmYes: {
    background: '#fef2f2',
    color: '#dc2626',
    border: '1px solid #fecaca',
    borderRadius: '6px',
    padding: '4px 12px',
    cursor: 'pointer',
    fontSize: '0.8rem',
    fontWeight: 600,
  },
  confirmNo: {
    background: '#f1f5f9',
    color: '#64748b',
    border: '1px solid #e2e8f0',
    borderRadius: '6px',
    padding: '4px 12px',
    cursor: 'pointer',
    fontSize: '0.8rem',
  },
};

const badgeBase: React.CSSProperties = {
  fontSize: '0.7rem',
  fontWeight: 600,
  padding: '2px 8px',
  borderRadius: '999px',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

export default function WordCard({ word, onToggle, onEdit, onDelete }: WordCardProps): React.JSX.Element {
  const [showConfirm, setShowConfirm] = useState(false);
  const isPhrase = word.phrase !== null && word.phrase.trim() !== '';
  const catColors = CATEGORY_COLORS[word.category];

  return (
    <div style={S.card}>
      <div style={S.topRow}>
        <div style={S.wordContent}>
          <div style={S.wordRow}>
            <span style={S.wordText}>{word.word}</span>
            {!isPhrase && (
              <span style={{ ...badgeBase, background: '#e0f2fe', color: '#0284c7' }}>word</span>
            )}
            <span style={{ ...badgeBase, background: catColors.bg, color: catColors.text }}>
              {word.category.toLowerCase()}
            </span>
          </div>
          {word.phrase !== null && word.phrase.trim() !== '' && (
            <p style={S.phraseText}>{word.phrase}</p>
          )}
        </div>

        <button
          role="switch"
          aria-checked={word.isActive}
          onClick={() => { onToggle(word.id, !word.isActive); }}
          style={{ ...S.toggle, background: word.isActive ? '#22c55e' : '#94a3b8' }}
          title={word.isActive ? 'Deactivate' : 'Activate'}
        >
          <span
            style={{
              ...S.toggleThumb,
              transform: word.isActive ? 'translateX(20px)' : 'translateX(2px)',
            }}
          />
        </button>
      </div>

      {showConfirm ? (
        <div style={S.confirmRow}>
          <span style={S.confirmText}>Delete this word?</span>
          <button
            style={S.confirmYes}
            onClick={() => { onDelete(word.id); setShowConfirm(false); }}
          >
            Delete
          </button>
          <button
            style={S.confirmNo}
            onClick={() => { setShowConfirm(false); }}
          >
            Cancel
          </button>
        </div>
      ) : (
        <div style={S.actionsRow}>
          <button
            style={S.actionBtn}
            aria-label="Edit word"
            onClick={() => { onEdit(word); }}
          >
            ✏️ Edit
          </button>
          <button
            style={S.actionBtnDanger}
            aria-label="Delete word"
            onClick={() => { setShowConfirm(true); }}
          >
            🗑️ Delete
          </button>
        </div>
      )}
    </div>
  );
}

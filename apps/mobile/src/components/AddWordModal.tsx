import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createWord, updateWord } from '../services/words.service';
import type { Word, CreateWordInput, UpdateWordInput } from '../services/words.service';

interface AddWordModalProps {
  isOpen: boolean;
  onClose: () => void;
  editWord: Word | null;
}

const CATEGORIES = ['DISCIPLINE', 'AFFIRMATION', 'INSTRUCTION', 'OTHER'] as const;
type Category = (typeof CATEGORIES)[number];

const S: Record<
  | 'overlay'
  | 'sheet'
  | 'header'
  | 'title'
  | 'closeBtn'
  | 'form'
  | 'field'
  | 'label'
  | 'input'
  | 'inputError'
  | 'textarea'
  | 'select'
  | 'errorBox'
  | 'submitBtn'
  | 'submitBtnDisabled'
  | 'cancelBtn',
  React.CSSProperties
> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    zIndex: 200,
    display: 'flex',
    alignItems: 'flex-end',
  },
  sheet: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: '20px 20px 0 0',
    padding: '24px 20px',
    paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
    maxHeight: '90vh',
    overflowY: 'auto',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  title: {
    fontSize: '1.1rem',
    fontWeight: 700,
    color: '#1e293b',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    fontSize: '1.4rem',
    cursor: 'pointer',
    color: '#94a3b8',
    padding: '4px',
    lineHeight: 1,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '0.875rem',
    fontWeight: 500,
    color: '#374151',
  },
  input: {
    width: '100%',
    minHeight: '48px',
    padding: '12px 14px',
    border: '1.5px solid #e2e8f0',
    borderRadius: '10px',
    fontSize: '1rem',
    color: '#1e293b',
    backgroundColor: '#f8fafc',
    outline: 'none',
    boxSizing: 'border-box',
  },
  inputError: {
    borderColor: '#f87171',
    backgroundColor: '#fff',
  },
  textarea: {
    width: '100%',
    padding: '12px 14px',
    border: '1.5px solid #e2e8f0',
    borderRadius: '10px',
    fontSize: '1rem',
    color: '#1e293b',
    backgroundColor: '#f8fafc',
    outline: 'none',
    boxSizing: 'border-box',
    resize: 'vertical',
    minHeight: '80px',
    fontFamily: 'inherit',
  },
  select: {
    width: '100%',
    minHeight: '48px',
    padding: '12px 14px',
    border: '1.5px solid #e2e8f0',
    borderRadius: '10px',
    fontSize: '1rem',
    color: '#1e293b',
    backgroundColor: '#f8fafc',
    outline: 'none',
    boxSizing: 'border-box',
    appearance: 'auto',
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#dc2626',
    borderRadius: '8px',
    padding: '10px 14px',
    fontSize: '0.875rem',
  },
  submitBtn: {
    width: '100%',
    minHeight: '48px',
    backgroundColor: '#4F46E5',
    color: '#fff',
    border: 'none',
    borderRadius: '10px',
    fontSize: '1rem',
    fontWeight: 600,
    cursor: 'pointer',
    marginTop: '4px',
  },
  submitBtnDisabled: {
    width: '100%',
    minHeight: '48px',
    backgroundColor: '#a5b4fc',
    color: '#fff',
    border: 'none',
    borderRadius: '10px',
    fontSize: '1rem',
    fontWeight: 600,
    cursor: 'not-allowed',
    marginTop: '4px',
  },
  cancelBtn: {
    width: '100%',
    minHeight: '44px',
    backgroundColor: 'transparent',
    color: '#64748b',
    border: '1.5px solid #e2e8f0',
    borderRadius: '10px',
    fontSize: '0.95rem',
    cursor: 'pointer',
  },
};

export default function AddWordModal({ isOpen, onClose, editWord }: AddWordModalProps): React.JSX.Element {
  const queryClient = useQueryClient();

  const [word, setWord] = useState('');
  const [phrase, setPhrase] = useState('');
  const [category, setCategory] = useState<Category>('OTHER');
  const [wordError, setWordError] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (editWord !== null) {
        setWord(editWord.word);
        setPhrase(editWord.phrase ?? '');
        setCategory(editWord.category);
      } else {
        setWord('');
        setPhrase('');
        setCategory('OTHER');
      }
      setWordError('');
      setFormError('');
    }
  }, [isOpen, editWord]);

  const createMutation = useMutation({
    mutationFn: (data: CreateWordInput) => createWord(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['words'] });
      onClose();
    },
    onError: (err: unknown) => {
      setFormError(err instanceof Error ? err.message : 'Failed to create word');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateWordInput }) => updateWord(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['words'] });
      onClose();
    },
    onError: (err: unknown) => {
      setFormError(err instanceof Error ? err.message : 'Failed to update word');
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault();
    const trimmedWord = word.trim();
    if (!trimmedWord) {
      setWordError('Word is required');
      return;
    }
    setWordError('');
    setFormError('');

    const phraseValue = phrase.trim();

    if (editWord !== null) {
      updateMutation.mutate({
        id: editWord.id,
        data: {
          word: trimmedWord,
          phrase: phraseValue !== '' ? phraseValue : null,
          category,
        },
      });
    } else {
      const createData: CreateWordInput = { word: trimmedWord, category };
      if (phraseValue !== '') {
        createData.phrase = phraseValue;
      }
      createMutation.mutate(createData);
    }
  }

  if (!isOpen) return <></>;

  return (
    <div style={S.overlay} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={S.sheet}>
        <div style={S.header}>
          <span style={S.title}>{editWord !== null ? 'Edit Word' : 'Add New Word'}</span>
          <button style={S.closeBtn} onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={(e) => { handleSubmit(e); }} noValidate style={S.form}>
          {formError && <div style={S.errorBox}>{formError}</div>}

          <div style={S.field}>
            <label style={S.label} htmlFor="modal-word">Word *</label>
            <input
              id="modal-word"
              type="text"
              value={word}
              onChange={(e) => { setWord(e.target.value); }}
              placeholder="e.g. focus"
              disabled={isPending}
              style={wordError ? { ...S.input, ...S.inputError } : S.input}
              autoComplete="off"
            />
            {wordError && (
              <span style={{ fontSize: '0.8125rem', color: '#dc2626' }}>{wordError}</span>
            )}
          </div>

          <div style={S.field}>
            <label style={S.label} htmlFor="modal-phrase">Phrase (optional)</label>
            <textarea
              id="modal-phrase"
              value={phrase}
              onChange={(e) => { setPhrase(e.target.value); }}
              placeholder="e.g. stay disciplined and keep going"
              disabled={isPending}
              style={S.textarea}
            />
          </div>

          <div style={S.field}>
            <label style={S.label} htmlFor="modal-category">Category</label>
            <select
              id="modal-category"
              value={category}
              onChange={(e) => { setCategory(e.target.value as Category); }}
              disabled={isPending}
              style={S.select}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.charAt(0) + cat.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={isPending}
            style={isPending ? S.submitBtnDisabled : S.submitBtn}
          >
            {isPending ? 'Saving…' : editWord !== null ? 'Save Changes' : 'Add Word'}
          </button>
          <button type="button" style={S.cancelBtn} onClick={onClose} disabled={isPending}>
            Cancel
          </button>
        </form>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getWords, updateWord, deleteWord } from '../../services/words.service';
import type { Word } from '../../services/words.service';
import WordCard from '../../components/WordCard';
import AddWordModal from '../../components/AddWordModal';

function SkeletonCard(): React.JSX.Element {
  return (
    <div
      style={{
        backgroundColor: '#fff',
        borderRadius: '12px',
        padding: '16px',
        marginBottom: '12px',
        border: '1px solid #e2e8f0',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ flex: 1 }}>
          <div
            style={{
              height: '18px',
              width: '40%',
              borderRadius: '6px',
              background: 'linear-gradient(90deg, #e2e8f0 25%, #f1f5f9 50%, #e2e8f0 75%)',
              backgroundSize: '200% 100%',
              animation: 'shimmer 1.4s infinite',
              marginBottom: '8px',
            }}
          />
          <div
            style={{
              height: '14px',
              width: '65%',
              borderRadius: '6px',
              background: 'linear-gradient(90deg, #e2e8f0 25%, #f1f5f9 50%, #e2e8f0 75%)',
              backgroundSize: '200% 100%',
              animation: 'shimmer 1.4s infinite',
            }}
          />
        </div>
        <div
          style={{
            width: '44px',
            height: '24px',
            borderRadius: '12px',
            background: '#e2e8f0',
          }}
        />
      </div>
    </div>
  );
}

function EmptyState(): React.JSX.Element {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '60px 24px',
        textAlign: 'center',
      }}
    >
      <span style={{ fontSize: '3rem', marginBottom: '16px' }}>📝</span>
      <p style={{ fontWeight: 600, fontSize: '1.05rem', color: '#1e293b', margin: '0 0 8px' }}>
        No words tracked yet
      </p>
      <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: 0 }}>
        Add your first word!
      </p>
    </div>
  );
}

export default function WordList(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<Word | null>(null);

  const { data: words, isLoading, isError, error } = useQuery({
    queryKey: ['words'],
    queryFn: getWords,
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateWord(id, { isActive }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['words'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteWord(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['words'] });
    },
  });

  function handleEdit(word: Word): void {
    setEditingWord(word);
    setModalOpen(true);
  }

  function handleCloseModal(): void {
    setModalOpen(false);
    setEditingWord(null);
  }

  function handleOpenAdd(): void {
    setEditingWord(null);
    setModalOpen(true);
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc' }}>
      {/* shimmer keyframe */}
      <style>{`@keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }`}</style>

      {/* Header */}
      <header
        style={{
          padding: '20px 20px 12px',
          backgroundColor: '#fff',
          borderBottom: '1px solid #e2e8f0',
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: '#1e293b', margin: 0 }}>
          My Words
        </h1>
        <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '4px 0 0' }}>
          Track and manage your words &amp; phrases
        </p>
      </header>

      {/* Content */}
      <div style={{ padding: '16px 16px 100px' }}>
        {isLoading && (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        )}

        {isError && (
          <div
            style={{
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '10px',
              padding: '16px',
              color: '#dc2626',
              fontSize: '0.9rem',
            }}
          >
            {error instanceof Error ? error.message : 'Failed to load words. Please try again.'}
          </div>
        )}

        {!isLoading && !isError && words !== undefined && words.length === 0 && <EmptyState />}

        {!isLoading && !isError && words !== undefined && words.length > 0 && (
          <div>
            {words.map((word) => (
              <WordCard
                key={word.id}
                word={word}
                onToggle={(id, isActive) => { toggleMutation.mutate({ id, isActive }); }}
                onEdit={handleEdit}
                onDelete={(id) => { deleteMutation.mutate(id); }}
              />
            ))}
          </div>
        )}
      </div>

      {/* FAB */}
      <button
        onClick={handleOpenAdd}
        aria-label="Add word"
        style={{
          position: 'fixed',
          bottom: '80px',
          right: '20px',
          width: '56px',
          height: '56px',
          borderRadius: '50%',
          backgroundColor: '#4F46E5',
          color: '#fff',
          border: 'none',
          fontSize: '1.6rem',
          cursor: 'pointer',
          boxShadow: '0 4px 16px rgba(79,70,229,0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 50,
          lineHeight: 1,
        }}
      >
        +
      </button>

      <AddWordModal
        isOpen={modalOpen}
        onClose={handleCloseModal}
        editWord={editingWord}
      />
    </div>
  );
}

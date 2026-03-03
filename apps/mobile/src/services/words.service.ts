import { apiFetch } from './auth.service';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export interface Word {
  id: string;
  word: string;
  phrase: string | null;
  category: 'DISCIPLINE' | 'AFFIRMATION' | 'INSTRUCTION' | 'OTHER';
  isActive: boolean;
  createdAt: string;
}

export interface CreateWordInput {
  word: string;
  phrase?: string;
  category?: string;
}

export interface UpdateWordInput {
  word?: string;
  phrase?: string | null;
  category?: string;
  isActive?: boolean;
}

export async function getWords(): Promise<Word[]> {
  const res = await apiFetch(`${API_BASE}/api/v1/words`);
  if (!res.ok) throw new Error('Failed to load words');
  return res.json() as Promise<Word[]>;
}

export async function createWord(data: CreateWordInput): Promise<Word> {
  const res = await apiFetch(`${API_BASE}/api/v1/words`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create word');
  return res.json() as Promise<Word>;
}

export async function updateWord(id: string, data: UpdateWordInput): Promise<Word> {
  const res = await apiFetch(`${API_BASE}/api/v1/words/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update word');
  return res.json() as Promise<Word>;
}

export async function deleteWord(id: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/api/v1/words/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete word');
}

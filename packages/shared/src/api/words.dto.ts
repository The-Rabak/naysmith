import type { WordCategory } from '../domain/word-config';

export interface CreateWordRequest {
  word: string;
  phrase?: string;
  category?: WordCategory;
}

export interface UpdateWordRequest {
  word?: string;
  phrase?: string;
  category?: WordCategory;
  isActive?: boolean;
}

export interface WordConfigResponse {
  id: string;
  word: string;
  phrase: string | null;
  category: WordCategory;
  isActive: boolean;
  createdAt: string;
}

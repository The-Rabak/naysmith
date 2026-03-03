export const WordCategory = {
  DISCIPLINE: 'DISCIPLINE',
  AFFIRMATION: 'AFFIRMATION',
  INSTRUCTION: 'INSTRUCTION',
  OTHER: 'OTHER',
} as const;
export type WordCategory = (typeof WordCategory)[keyof typeof WordCategory];

export interface WordConfig {
  id: string;
  userId: string;
  word: string;
  phrase: string | null;
  category: WordCategory;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { WordsService } from './words.service';
import { PrismaService } from '../prisma/prisma.service';
import { WordCategory } from '@prisma/client';

const mockWordConfig = {
  id: 'word-uuid-1',
  userId: 'user-uuid-1',
  word: 'stop',
  phrase: null,
  category: WordCategory.DISCIPLINE,
  isActive: true,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPrisma = {
  wordConfig: {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
};

describe('WordsService', () => {
  let service: WordsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WordsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<WordsService>(WordsService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a word config', async () => {
      mockPrisma.wordConfig.create.mockResolvedValue(mockWordConfig);

      const result = await service.create('user-uuid-1', {
        word: 'stop',
        category: WordCategory.DISCIPLINE,
      });

      expect(result).toEqual(mockWordConfig);
      expect(mockPrisma.wordConfig.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-uuid-1',
          word: 'stop',
          phrase: undefined,
          category: WordCategory.DISCIPLINE,
        },
      });
    });
  });

  describe('findAll', () => {
    it('should return active words for user', async () => {
      mockPrisma.wordConfig.findMany.mockResolvedValue([mockWordConfig]);

      const result = await service.findAll('user-uuid-1');

      expect(result).toEqual([mockWordConfig]);
      expect(mockPrisma.wordConfig.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-uuid-1', deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('update', () => {
    it('should update word config when found', async () => {
      mockPrisma.wordConfig.findFirst.mockResolvedValue(mockWordConfig);
      const updated = { ...mockWordConfig, word: 'no' };
      mockPrisma.wordConfig.update.mockResolvedValue(updated);

      const result = await service.update('word-uuid-1', 'user-uuid-1', { word: 'no' });

      expect(result).toEqual(updated);
    });

    it('should throw NotFoundException when word not found or belongs to another user', async () => {
      mockPrisma.wordConfig.findFirst.mockResolvedValue(null);

      await expect(service.update('word-uuid-1', 'user-uuid-2', { word: 'no' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should soft-delete word config', async () => {
      mockPrisma.wordConfig.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('word-uuid-1', 'user-uuid-1');

      expect(mockPrisma.wordConfig.updateMany).toHaveBeenCalledWith({
        where: { id: 'word-uuid-1', userId: 'user-uuid-1', deletedAt: null },
        data: { deletedAt: expect.any(Date) },
      });
    });

    it('should throw NotFoundException when nothing was soft-deleted', async () => {
      mockPrisma.wordConfig.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.remove('word-uuid-1', 'other-user')).rejects.toThrow(NotFoundException);
    });
  });
});

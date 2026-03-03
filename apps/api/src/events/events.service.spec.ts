import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { EventsService } from './events.service';
import { WordsService } from '../words/words.service';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUES } from '../queue/queue.constants';

const MOCK_USER_ID = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
const MOCK_WORD_CONFIG_ID = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
const MOCK_DEVICE_ID = 'cccccccc-cccc-4ccc-cccc-cccccccccccc';

const makeEvent = (id: string, wordConfigId = MOCK_WORD_CONFIG_ID) => ({
  id,
  wordConfigId,
  deviceId: MOCK_DEVICE_ID,
  confidence: 0.9,
  detectedAt: new Date().toISOString(),
});

const mockQueue = { addBulk: jest.fn() };
const mockWordsService = { findAll: jest.fn() };
const mockPrisma = { wordEvent: { findMany: jest.fn() } };

describe('EventsService', () => {
  let service: EventsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        { provide: getQueueToken(QUEUES.WORD_EVENTS), useValue: mockQueue },
        { provide: WordsService, useValue: mockWordsService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<EventsService>(EventsService);
    jest.clearAllMocks();
  });

  const EVENT_ID_1 = '018e7c4a-1111-7000-a000-000000000001';
  const EVENT_ID_2 = '018e7c4a-2222-7000-a000-000000000002';
  const EVENT_ID_3 = '018e7c4a-3333-7000-a000-000000000003';
  const EVENT_ID_4 = '018e7c4a-4444-7000-a000-000000000004';

  describe('ingest', () => {
    it('accepts valid events and enqueues them with addBulk', async () => {
      mockWordsService.findAll.mockResolvedValue([{ id: MOCK_WORD_CONFIG_ID }]);
      mockPrisma.wordEvent.findMany.mockResolvedValue([]);
      mockQueue.addBulk.mockResolvedValue([{}]);

      const result = await service.ingest(MOCK_USER_ID, {
        events: [makeEvent(EVENT_ID_1)],
      });

      expect(result.accepted).toEqual([EVENT_ID_1]);
      expect(result.rejected).toEqual([]);
      expect(result.duplicates).toEqual([]);
      expect(mockQueue.addBulk).toHaveBeenCalledTimes(1);
      expect(mockQueue.addBulk).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ opts: { jobId: EVENT_ID_1 } }),
        ]),
      );
    });

    it('rejects events whose wordConfigId does not belong to the user', async () => {
      mockWordsService.findAll.mockResolvedValue([{ id: 'other-word-id' }]);
      mockPrisma.wordEvent.findMany.mockResolvedValue([]);

      const result = await service.ingest(MOCK_USER_ID, {
        events: [makeEvent(EVENT_ID_2, MOCK_WORD_CONFIG_ID)],
      });

      expect(result.rejected).toEqual([EVENT_ID_2]);
      expect(result.accepted).toEqual([]);
      expect(mockQueue.addBulk).not.toHaveBeenCalled();
    });

    it('flags duplicate event IDs already in the database', async () => {
      mockWordsService.findAll.mockResolvedValue([{ id: MOCK_WORD_CONFIG_ID }]);
      mockPrisma.wordEvent.findMany.mockResolvedValue([{ id: EVENT_ID_3 }]);

      const result = await service.ingest(MOCK_USER_ID, {
        events: [makeEvent(EVENT_ID_3)],
      });

      expect(result.duplicates).toEqual([EVENT_ID_3]);
      expect(result.accepted).toEqual([]);
      expect(mockQueue.addBulk).not.toHaveBeenCalled();
    });

    it('skips addBulk when all events are rejected or duplicate', async () => {
      mockWordsService.findAll.mockResolvedValue([]);
      mockPrisma.wordEvent.findMany.mockResolvedValue([]);

      const result = await service.ingest(MOCK_USER_ID, {
        events: [makeEvent(EVENT_ID_4)],
      });

      expect(result.rejected).toHaveLength(1);
      expect(mockQueue.addBulk).not.toHaveBeenCalled();
    });

    it('correctly partitions a mixed batch', async () => {
      mockWordsService.findAll.mockResolvedValue([{ id: MOCK_WORD_CONFIG_ID }]);
      mockPrisma.wordEvent.findMany.mockResolvedValue([{ id: EVENT_ID_3 }]);

      const result = await service.ingest(MOCK_USER_ID, {
        events: [
          makeEvent(EVENT_ID_1),                       // accepted
          makeEvent(EVENT_ID_2, 'dddddddd-dddd-4ddd-dddd-dddddddddddd'), // rejected
          makeEvent(EVENT_ID_3),                       // duplicate
        ],
      });

      expect(result.accepted).toEqual([EVENT_ID_1]);
      expect(result.rejected).toEqual([EVENT_ID_2]);
      expect(result.duplicates).toEqual([EVENT_ID_3]);
      expect(mockQueue.addBulk).toHaveBeenCalledTimes(1);
    });
  });
});

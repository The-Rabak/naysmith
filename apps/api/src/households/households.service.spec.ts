import { Test, TestingModule } from '@nestjs/testing';
import { HouseholdsService } from './households.service';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException, NotFoundException, ConflictException } from '@nestjs/common';

describe('HouseholdsService', () => {
  let service: HouseholdsService;

  const mockPrisma = {
    user: {
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
    household: {
      findFirst: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HouseholdsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<HouseholdsService>(HouseholdsService);
    jest.clearAllMocks();
  });

  describe('generateInviteCode', () => {
    it('should generate and return an 8-char hex invite code', async () => {
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue({ householdId: 'hh-1' });
      mockPrisma.household.update.mockResolvedValue({});

      const result = await service.generateInviteCode('user-1');

      expect(result.inviteCode).toHaveLength(8);
      expect(result.inviteCode).toMatch(/^[a-f0-9]{8}$/);
    });

    it('should throw NotFoundException when user has no household', async () => {
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue({ householdId: null });

      await expect(service.generateInviteCode('user-1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('joinHousehold', () => {
    it('should throw NotFoundException for invalid invite code', async () => {
      mockPrisma.household.findFirst.mockResolvedValue(null);

      await expect(
        service.joinHousehold('user-1', { inviteCode: 'invalid1' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when user already in household', async () => {
      mockPrisma.household.findFirst.mockResolvedValue({ id: 'hh-1', name: 'Test' });
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue({ householdId: 'hh-1' });

      await expect(
        service.joinHousehold('user-1', { inviteCode: 'a1b2c3d4' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should join household and return updated household with members', async () => {
      const mockHousehold = {
        id: 'hh-2',
        name: 'Test Family',
        inviteCode: 'a1b2c3d4',
        createdAt: new Date(),
        updatedAt: new Date(),
        users: [{ id: 'user-1', email: 'test@example.com', name: 'Test', role: 'USER', status: 'ACTIVE', createdAt: new Date() }],
      };
      mockPrisma.household.findFirst.mockResolvedValue({ id: 'hh-2', name: 'Test Family' });
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue({ householdId: 'hh-1' });
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.household.findUniqueOrThrow.mockResolvedValue(mockHousehold);

      const result = await service.joinHousehold('user-1', { inviteCode: 'a1b2c3d4' });

      expect(result).toEqual(mockHousehold);
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { householdId: 'hh-2' },
      });
    });
  });

  describe('getHouseholdMembers', () => {
    it('should throw ForbiddenException when user not a member', async () => {
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue({ householdId: 'hh-2' });

      await expect(service.getHouseholdMembers('hh-1', 'user-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should return members when user is a member', async () => {
      const members = [
        { id: 'user-1', email: 'a@example.com', name: 'Alice', role: 'USER', status: 'ACTIVE', createdAt: new Date() },
      ];
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue({ householdId: 'hh-1' });
      mockPrisma.household.findUniqueOrThrow.mockResolvedValue({
        id: 'hh-1',
        name: 'Test',
        users: members,
      });

      const result = await service.getHouseholdMembers('hh-1', 'user-1');

      expect(result).toEqual(members);
    });
  });
});

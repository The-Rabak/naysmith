import { Test, TestingModule } from '@nestjs/testing';
import { AdminService } from './admin.service';
import { PrismaService } from '../prisma/prisma.service';
import { UserStatus, UserRole } from '@prisma/client';

const mockPrisma = {
  user: {
    findMany: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
  household: {
    findMany: jest.fn(),
    count: jest.fn(),
  },
  device: {
    count: jest.fn(),
  },
  auditLog: {
    create: jest.fn(),
  },
};

describe('AdminService', () => {
  let service: AdminService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
    jest.clearAllMocks();
  });

  describe('getUsers', () => {
    it('should return user list with only allowed fields', async () => {
      const mockUsers = [
        {
          id: 'user-1',
          name: 'Alice',
          email: 'alice@example.com',
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
          createdAt: new Date(),
        },
      ];
      mockPrisma.user.findMany.mockResolvedValue(mockUsers);

      const result = await service.getUsers();

      expect(result).toEqual(mockUsers);
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('updateUserStatus', () => {
    it('should update user status and create audit log', async () => {
      const updatedUser = { id: 'user-1', status: UserStatus.SUSPENDED };
      mockPrisma.user.update.mockResolvedValue(updatedUser);
      mockPrisma.auditLog.create.mockResolvedValue({});

      const currentUser = { sub: 'admin-1', email: 'admin@example.com', role: 'ADMIN' };
      const result = await service.updateUserStatus('user-1', UserStatus.SUSPENDED, currentUser);

      expect(result).toEqual(updatedUser);
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { status: UserStatus.SUSPENDED },
        select: { id: true, status: true },
      });
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          adminId: 'admin-1',
          action: 'USER_STATUS_CHANGED',
          metadata: { targetUserId: 'user-1', newStatus: UserStatus.SUSPENDED },
        },
      });
    });
  });

  describe('getHouseholds', () => {
    it('should return households with memberCount', async () => {
      const mockHouseholds = [
        {
          id: 'hh-1',
          name: 'Smith Family',
          createdAt: new Date(),
          _count: { users: 3 },
        },
      ];
      mockPrisma.household.findMany.mockResolvedValue(mockHouseholds);

      const result = await service.getHouseholds();

      expect(result).toEqual([
        { id: 'hh-1', name: 'Smith Family', createdAt: mockHouseholds[0]!.createdAt, memberCount: 3 },
      ]);
    });
  });

  describe('getStats', () => {
    it('should return totalUsers, totalHouseholds, totalDevices', async () => {
      mockPrisma.user.count.mockResolvedValue(42);
      mockPrisma.household.count.mockResolvedValue(10);
      mockPrisma.device.count.mockResolvedValue(25);

      const result = await service.getStats();

      expect(result).toEqual({ totalUsers: 42, totalHouseholds: 10, totalDevices: 25 });
    });

    it('should NOT query word_events, word_configs, or analytics_rollups', async () => {
      mockPrisma.user.count.mockResolvedValue(0);
      mockPrisma.household.count.mockResolvedValue(0);
      mockPrisma.device.count.mockResolvedValue(0);

      await service.getStats();

      // Verify privacy isolation: only users, households, devices are counted
      expect(mockPrisma.user.count).toHaveBeenCalled();
      expect(mockPrisma.household.count).toHaveBeenCalled();
      expect(mockPrisma.device.count).toHaveBeenCalled();
    });
  });
});

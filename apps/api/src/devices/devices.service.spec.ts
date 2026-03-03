import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { EnrollmentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DevicesService } from './devices.service';

const MOCK_USER_ID = 'user-uuid-1';
const MOCK_DEVICE_ID = 'device-uuid-1';

const mockDevice = {
  id: MOCK_DEVICE_ID,
  userId: MOCK_USER_ID,
  name: 'Test Phone',
  platform: 'android',
  enrollmentStatus: EnrollmentStatus.NOT_ENROLLED,
  enrollmentSamples: 0,
  lastEnrolledAt: null,
  lastSyncAt: null,
  registeredAt: new Date(),
  deregisteredAt: null,
};

const mockPrisma = {
  device: {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
};

describe('DevicesService', () => {
  let service: DevicesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DevicesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<DevicesService>(DevicesService);
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('creates device for user', async () => {
      mockPrisma.device.create.mockResolvedValue(mockDevice);
      const result = await service.register(MOCK_USER_ID, { name: 'Test Phone' });
      expect(mockPrisma.device.create).toHaveBeenCalledWith({
        data: { userId: MOCK_USER_ID, name: 'Test Phone', platform: 'android' },
      });
      expect(result).toEqual(mockDevice);
    });
  });

  describe('findAllForUser', () => {
    it('returns active devices for user', async () => {
      mockPrisma.device.findMany.mockResolvedValue([mockDevice]);
      const result = await service.findAllForUser(MOCK_USER_ID);
      expect(mockPrisma.device.findMany).toHaveBeenCalledWith({
        where: { userId: MOCK_USER_ID, deregisteredAt: null },
        orderBy: { registeredAt: 'desc' },
      });
      expect(result).toEqual([mockDevice]);
    });
  });

  describe('update', () => {
    it('updates device name when owner', async () => {
      mockPrisma.device.findFirst.mockResolvedValue(mockDevice);
      const updated = { ...mockDevice, name: 'New Name' };
      mockPrisma.device.update.mockResolvedValue(updated);
      const result = await service.update(MOCK_DEVICE_ID, MOCK_USER_ID, { name: 'New Name' });
      expect(result.name).toBe('New Name');
    });

    it('throws NotFoundException when device not found or not owned', async () => {
      mockPrisma.device.findFirst.mockResolvedValue(null);
      await expect(service.update(MOCK_DEVICE_ID, 'other-user', { name: 'x' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateVoiceProfile', () => {
    it('updates enrollment status without accepting biometric data', async () => {
      mockPrisma.device.findFirst.mockResolvedValue(mockDevice);
      const updated = { ...mockDevice, enrollmentStatus: EnrollmentStatus.ENROLLING, enrollmentSamples: 3 };
      mockPrisma.device.update.mockResolvedValue(updated);
      const result = await service.updateVoiceProfile(MOCK_DEVICE_ID, MOCK_USER_ID, {
        enrollmentStatus: EnrollmentStatus.ENROLLING,
        enrollmentSamples: 3,
      });
      expect(result.enrollmentStatus).toBe(EnrollmentStatus.ENROLLING);
      expect(result.enrollmentSamples).toBe(3);
    });
  });

  describe('deregister', () => {
    it('soft-deletes by setting deregisteredAt', async () => {
      mockPrisma.device.findFirst.mockResolvedValue(mockDevice);
      mockPrisma.device.update.mockResolvedValue({ ...mockDevice, deregisteredAt: new Date() });
      await service.deregister(MOCK_DEVICE_ID, MOCK_USER_ID);
      expect(mockPrisma.device.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: MOCK_DEVICE_ID }, data: expect.objectContaining({ deregisteredAt: expect.any(Date) }) }),
      );
    });

    it('throws NotFoundException when device not owned', async () => {
      mockPrisma.device.findFirst.mockResolvedValue(null);
      await expect(service.deregister(MOCK_DEVICE_ID, 'other-user')).rejects.toThrow(NotFoundException);
    });
  });
});

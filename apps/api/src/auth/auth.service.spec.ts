import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { UnauthorizedException } from '@nestjs/common';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: jest.Mocked<PrismaService>;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
    },
    household: {
      create: jest.fn(),
    },
    refreshToken: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn().mockReturnValue('mock.access.token'),
  };

  const mockConfigService = {
    getOrThrow: jest.fn().mockReturnValue('test-secret-32-chars-minimum-ok!'),
    get: jest.fn().mockReturnValue('15m'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prisma = module.get(PrismaService);

    jest.clearAllMocks();
    mockJwtService.sign.mockReturnValue('mock.access.token');
    mockConfigService.get.mockReturnValue('15m');
  });

  describe('hashToken (via createHash)', () => {
    it('should return a deterministic SHA-256 hex string', () => {
      const { createHash } = require('crypto');
      const hash = (t: string) => createHash('sha256').update(t).digest('hex');
      const hash1 = hash('test-token');
      const hash2 = hash('test-token');
      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);
      expect(hash1).toMatch(/^[a-f0-9]+$/);
    });

    it('should return different hashes for different tokens', () => {
      const { createHash } = require('crypto');
      const hash = (t: string) => createHash('sha256').update(t).digest('hex');
      const hash1 = hash('token-a');
      const hash2 = hash('token-b');
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('logout', () => {
    it('should revoke entire token family when refresh token found', async () => {
      const { createHash } = require('crypto');
      const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
      const fakeToken = 'some-refresh-token';
      const tokenHash = hashToken(fakeToken);
      const family = 'family-uuid-1234';

      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        tokenHash,
        family,
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 10000),
        revokedAt: null,
      });
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      await service.logout(fakeToken);

      expect(mockPrisma.refreshToken.findUnique).toHaveBeenCalledWith({
        where: { tokenHash },
      });
      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { family },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('should do nothing when refresh token not found', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue(null);

      await service.logout('unknown-token');

      expect(mockPrisma.refreshToken.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('should throw UnauthorizedException for invalid token', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refresh('invalid-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException and revoke family for revoked token', async () => {
      const { createHash } = require('crypto');
      const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
      const fakeToken = 'revoked-token';
      const tokenHash = hashToken(fakeToken);

      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        tokenHash,
        family: 'family-uuid',
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 10000),
        revokedAt: new Date(), // already revoked
      });
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      await expect(service.refresh(fakeToken)).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { family: 'family-uuid' },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('login', () => {
    it('should throw UnauthorizedException for non-existent user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login({ email: 'x@x.com', password: 'pw' })).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});

import { ForbiddenException, Injectable } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getUsers() {
    return this.prisma.user.findMany({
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
  }

  async updateUserStatus(id: string, status: UserStatus, currentUser: JwtPayload) {
    if (id === currentUser.sub) {
      throw new ForbiddenException('Cannot change your own status');
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: { status },
      select: { id: true, status: true },
    });

    await this.prisma.auditLog.create({
      data: {
        adminId: currentUser.sub,
        action: 'USER_STATUS_CHANGED',
        metadata: { targetUserId: id, newStatus: status },
      },
    });

    return user;
  }

  async getHouseholds() {
    const households = await this.prisma.household.findMany({
      select: {
        id: true,
        name: true,
        createdAt: true,
        _count: { select: { users: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return households.map((h) => ({
      id: h.id,
      name: h.name,
      createdAt: h.createdAt,
      memberCount: h._count.users,
    }));
  }

  async getStats() {
    const [totalUsers, totalHouseholds, totalDevices] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.household.count(),
      this.prisma.device.count(),
    ]);

    return { totalUsers, totalHouseholds, totalDevices };
  }
}

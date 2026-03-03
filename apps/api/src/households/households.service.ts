import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { JoinHouseholdDto } from './dto/join-household.dto';

const MEMBER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  status: true,
  createdAt: true,
} as const;

@Injectable()
export class HouseholdsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyHousehold(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { householdId: true },
    });

    if (!user.householdId) throw new NotFoundException('User has no household');

    return this.prisma.household.findUniqueOrThrow({
      where: { id: user.householdId },
      include: { users: { select: MEMBER_SELECT } },
    });
  }

  async generateInviteCode(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { householdId: true },
    });

    if (!user.householdId) throw new NotFoundException('User has no household');

    const inviteCode = randomBytes(4).toString('hex');

    await this.prisma.household.update({
      where: { id: user.householdId },
      data: { inviteCode },
    });

    return { inviteCode };
  }

  async joinHousehold(userId: string, dto: JoinHouseholdDto) {
    const household = await this.prisma.household.findFirst({
      where: { inviteCode: dto.inviteCode },
    });

    if (!household) throw new NotFoundException('Invalid invite code');

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { householdId: true },
    });

    if (user.householdId === household.id) {
      throw new ConflictException('You are already a member of this household');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { householdId: household.id },
    });

    return this.prisma.household.findUniqueOrThrow({
      where: { id: household.id },
      include: { users: { select: MEMBER_SELECT } },
    });
  }

  async getHouseholdMembers(householdId: string, userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { householdId: true },
    });

    if (user.householdId !== householdId) {
      throw new ForbiddenException('You are not a member of this household');
    }

    const household = await this.prisma.household.findUniqueOrThrow({
      where: { id: householdId },
      include: { users: { select: MEMBER_SELECT } },
    });

    return household.users;
  }
}

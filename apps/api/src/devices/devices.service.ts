import { Injectable, NotFoundException } from '@nestjs/common';
import { Device } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { RegisterDeviceDto } from './dto/register-device.dto';
import type { UpdateDeviceDto } from './dto/update-device.dto';
import type { UpdateVoiceProfileDto } from './dto/update-voice-profile.dto';

@Injectable()
export class DevicesService {
  constructor(private readonly prisma: PrismaService) {}

  async register(userId: string, dto: RegisterDeviceDto): Promise<Device> {
    return this.prisma.device.create({
      data: {
        userId,
        name: dto.name,
        platform: dto.platform ?? 'android',
      },
    });
  }

  async findAllForUser(userId: string): Promise<Device[]> {
    return this.prisma.device.findMany({
      where: { userId, deregisteredAt: null },
      orderBy: { registeredAt: 'desc' },
    });
  }

  async update(id: string, userId: string, dto: UpdateDeviceDto): Promise<Device> {
    await this.assertOwnership(id, userId);
    return this.prisma.device.update({ where: { id }, data: dto });
  }

  async updateVoiceProfile(id: string, userId: string, dto: UpdateVoiceProfileDto): Promise<Device> {
    await this.assertOwnership(id, userId);

    const data: Record<string, unknown> = {};
    if (dto.enrollmentStatus !== undefined) data['enrollmentStatus'] = dto.enrollmentStatus;
    if (dto.enrollmentSamples !== undefined) data['enrollmentSamples'] = dto.enrollmentSamples;
    if (dto.lastEnrolledAt !== undefined) data['lastEnrolledAt'] = new Date(dto.lastEnrolledAt);

    return this.prisma.device.update({ where: { id }, data });
  }

  async deregister(id: string, userId: string): Promise<void> {
    await this.assertOwnership(id, userId);
    await this.prisma.device.update({
      where: { id },
      data: { deregisteredAt: new Date() },
    });
  }

  private async assertOwnership(id: string, userId: string): Promise<void> {
    const device = await this.prisma.device.findFirst({
      where: { id, userId, deregisteredAt: null },
    });
    if (!device) throw new NotFoundException('Device not found');
  }
}

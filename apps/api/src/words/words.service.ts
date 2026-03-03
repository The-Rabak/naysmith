import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateWordDto } from './dto/create-word.dto';
import type { UpdateWordDto } from './dto/update-word.dto';

@Injectable()
export class WordsService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateWordDto) {
    return this.prisma.wordConfig.create({
      data: {
        userId,
        word: dto.word,
        phrase: dto.phrase ?? null,
        ...(dto.category !== undefined && { category: dto.category }),
      },
    });
  }

  findAll(userId: string) {
    return this.prisma.wordConfig.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(id: string, userId: string, dto: UpdateWordDto) {
    const word = await this.prisma.wordConfig.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!word) throw new NotFoundException('Word config not found');

    return this.prisma.wordConfig.update({
      where: { id },
      data: {
        ...(dto.word !== undefined && { word: dto.word }),
        ...(dto.phrase !== undefined && { phrase: dto.phrase }),
        ...(dto.category !== undefined && { category: dto.category }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async remove(id: string, userId: string) {
    const count = await this.prisma.wordConfig.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count.count === 0) throw new NotFoundException('Word config not found');
  }
}

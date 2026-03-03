import { IsString, IsOptional, IsEnum, IsBoolean } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { WordCategory } from '@prisma/client';

export class UpdateWordDto {
  @ApiPropertyOptional({ example: 'stop' })
  @IsOptional()
  @IsString()
  word?: string;

  @ApiPropertyOptional({ example: "don't touch that", nullable: true })
  @IsOptional()
  @IsString()
  phrase?: string | null;

  @ApiPropertyOptional({ enum: WordCategory })
  @IsOptional()
  @IsEnum(WordCategory)
  category?: WordCategory;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

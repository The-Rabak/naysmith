import { IsString, IsOptional, IsEnum, MinLength, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WordCategory } from '@prisma/client';

export class CreateWordDto {
  @ApiProperty({ example: 'stop', minLength: 1, maxLength: 50 })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  word!: string;

  @ApiPropertyOptional({ example: "don't touch that", maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  phrase?: string;

  @ApiPropertyOptional({ enum: WordCategory, default: WordCategory.OTHER })
  @IsOptional()
  @IsEnum(WordCategory)
  category?: WordCategory;
}

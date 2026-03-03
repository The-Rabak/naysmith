import {
  IsUUID,
  IsNumber,
  Min,
  Max,
  IsISO8601,
  IsArray,
  ArrayMaxSize,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class IngestEventDto {
  @ApiProperty({ description: 'UUIDv7 client-generated event ID' })
  @IsUUID('all')
  id!: string;

  @ApiProperty()
  @IsUUID('4')
  wordConfigId!: string;

  @ApiProperty()
  @IsUUID('4')
  deviceId!: string;

  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence!: number;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  @IsISO8601()
  detectedAt!: string;
  // NO transcriptContext or any speech data — privacy rule
}

export class IngestEventsBatchDto {
  @ApiProperty({ type: [IngestEventDto], maxItems: 100 })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => IngestEventDto)
  events!: IngestEventDto[];
}

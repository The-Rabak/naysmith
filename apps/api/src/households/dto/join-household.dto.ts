import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class JoinHouseholdDto {
  @ApiProperty({ example: 'a1b2c3d4', description: '8-character hex invite code' })
  @IsString()
  @Length(8, 8)
  inviteCode!: string;
}

import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class OAuthGoogleDto {
  @ApiProperty({ description: 'Google ID token from the mobile client' })
  @IsString()
  @IsNotEmpty()
  idToken!: string;
}

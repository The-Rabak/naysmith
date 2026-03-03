import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Version,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { DevicesService } from './devices.service';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { UpdateDeviceDto } from './dto/update-device.dto';
import { UpdateVoiceProfileDto } from './dto/update-voice-profile.dto';

@ApiTags('devices')
@ApiBearerAuth()
@Controller('devices')
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @Post()
  @Version('1')
  @ApiOperation({ summary: 'Register a new device' })
  register(@CurrentUser() user: JwtPayload, @Body() dto: RegisterDeviceDto) {
    return this.devicesService.register(user.sub, dto);
  }

  @Get()
  @Version('1')
  @ApiOperation({ summary: "List current user's active devices" })
  findAll(@CurrentUser() user: JwtPayload) {
    return this.devicesService.findAllForUser(user.sub);
  }

  @Patch(':id')
  @Version('1')
  @ApiOperation({ summary: 'Update device name' })
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeviceDto,
  ) {
    return this.devicesService.update(id, user.sub, dto);
  }

  @Post(':id/voice-profile')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update voice enrollment metadata (status + sample count only — no biometric data)' })
  updateVoiceProfile(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVoiceProfileDto,
  ) {
    return this.devicesService.updateVoiceProfile(id, user.sub, dto);
  }

  @Delete(':id')
  @Version('1')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deregister (soft-delete) a device' })
  deregister(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.devicesService.deregister(id, user.sub);
  }
}

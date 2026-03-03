import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
  Version,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { AdminGuard } from './guards/admin.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@UseGuards(AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  @Version('1')
  @ApiOperation({ summary: 'List all users (id, name, email, role, status, createdAt)' })
  getUsers() {
    return this.adminService.getUsers();
  }

  @Patch('users/:id/status')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update user status (ACTIVE | SUSPENDED | PENDING_DELETION)' })
  updateUserStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() currentUser: JwtPayload,
  ) {
    return this.adminService.updateUserStatus(id, dto.status, currentUser);
  }

  @Get('households')
  @Version('1')
  @ApiOperation({ summary: 'List all households with member count' })
  getHouseholds() {
    return this.adminService.getHouseholds();
  }

  @Get('stats')
  @Version('1')
  @ApiOperation({ summary: 'Get platform stats (totalUsers, totalHouseholds, totalDevices)' })
  getStats() {
    return this.adminService.getStats();
  }
}

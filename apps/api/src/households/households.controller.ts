import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HouseholdsService } from './households.service';
import { JoinHouseholdDto } from './dto/join-household.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';

@ApiBearerAuth()
@ApiTags('households')
@Controller('households')
export class HouseholdsController {
  constructor(private readonly householdsService: HouseholdsService) {}

  @Get('me')
  @Version('1')
  @ApiOperation({ summary: "Get current user's household with members" })
  getMyHousehold(@CurrentUser() user: JwtPayload) {
    return this.householdsService.getMyHousehold(user.sub);
  }

  @Post('invite')
  @Version('1')
  @ApiOperation({ summary: 'Generate a new invite code for the household' })
  generateInviteCode(@CurrentUser() user: JwtPayload) {
    return this.householdsService.generateInviteCode(user.sub);
  }

  @Post('join')
  @Version('1')
  @ApiOperation({ summary: 'Join a household using an invite code' })
  joinHousehold(@CurrentUser() user: JwtPayload, @Body() dto: JoinHouseholdDto) {
    return this.householdsService.joinHousehold(user.sub, dto);
  }

  @Get(':id/members')
  @Version('1')
  @ApiOperation({ summary: 'List members of a specific household' })
  getHouseholdMembers(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return this.householdsService.getHouseholdMembers(id, user.sub);
  }
}

import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { TrendQueryDto, DateRangeQueryDto } from './dto/analytics-query.dto';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller({ path: 'analytics', version: '1' })
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('summary')
  getSummary(@CurrentUser() user: JwtPayload) {
    return this.analyticsService.getSummary(user.sub);
  }

  @Get('trend')
  getTrend(@CurrentUser() user: JwtPayload, @Query() query: TrendQueryDto) {
    const from = query.from
      ? new Date(query.from)
      : (() => { const d = new Date(); d.setDate(d.getDate() - 30); return d; })();
    const to = query.to ? new Date(query.to) : new Date();
    return this.analyticsService.getTrend(user.sub, from, to, query.granularity ?? 'daily');
  }

  @Get('words')
  getWordBreakdown(@CurrentUser() user: JwtPayload, @Query() query: DateRangeQueryDto) {
    const from = query.from
      ? new Date(query.from)
      : (() => { const d = new Date(); d.setDate(d.getDate() - 30); return d; })();
    const to = query.to ? new Date(query.to) : new Date();
    return this.analyticsService.getWordBreakdown(user.sub, from, to);
  }

  @Get('time-of-day')
  getTimeOfDay(@CurrentUser() user: JwtPayload, @Query() query: DateRangeQueryDto) {
    const from = query.from
      ? new Date(query.from)
      : (() => { const d = new Date(); d.setDate(d.getDate() - 30); return d; })();
    const to = query.to ? new Date(query.to) : new Date();
    return this.analyticsService.getTimeOfDay(user.sub, from, to);
  }
}

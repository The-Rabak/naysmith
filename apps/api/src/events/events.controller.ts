import {
  Controller,
  Post,
  Body,
  Version,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { EventsService } from './events.service';
import { IngestEventsBatchDto } from './dto/ingest-events.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';

@ApiBearerAuth()
@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post('ingest')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 1000, ttl: 60000 } })
  @ApiOperation({ summary: 'Ingest a batch of word events from a mobile device' })
  ingest(@CurrentUser() user: JwtPayload, @Body() dto: IngestEventsBatchDto) {
    return this.eventsService.ingest(user.sub, dto);
  }
}

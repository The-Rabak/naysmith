import { Controller, Get, Version } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from './common/decorators/public.decorator';
import { AppService } from './app.service';

@ApiTags('health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  @Version('1')
  @Public()
  @ApiOperation({ summary: 'Health check' })
  getHealth(): { status: string } {
    return this.appService.getHealth();
  }
}

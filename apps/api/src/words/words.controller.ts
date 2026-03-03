import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  Version,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { WordsService } from './words.service';
import { CreateWordDto } from './dto/create-word.dto';
import { UpdateWordDto } from './dto/update-word.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';

@ApiBearerAuth()
@ApiTags('words')
@Controller('words')
export class WordsController {
  constructor(private readonly wordsService: WordsService) {}

  @Post()
  @Version('1')
  @ApiOperation({ summary: 'Create a tracked word/phrase' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateWordDto) {
    return this.wordsService.create(user.sub, dto);
  }

  @Get()
  @Version('1')
  @ApiOperation({ summary: 'List active tracked words' })
  findAll(@CurrentUser() user: JwtPayload) {
    return this.wordsService.findAll(user.sub);
  }

  @Patch(':id')
  @Version('1')
  @ApiOperation({ summary: 'Update a tracked word/phrase' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateWordDto,
  ) {
    return this.wordsService.update(id, user.sub, dto);
  }

  @Delete(':id')
  @Version('1')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a tracked word/phrase' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return this.wordsService.remove(id, user.sub);
  }
}

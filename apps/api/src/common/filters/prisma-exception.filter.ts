import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const statusMap: Record<string, number> = {
      P2002: HttpStatus.CONFLICT,           // Unique constraint violation
      P2025: HttpStatus.NOT_FOUND,          // Record not found
      P2003: HttpStatus.BAD_REQUEST,        // Foreign key constraint violation
      P2014: HttpStatus.BAD_REQUEST,        // Relation violation
    };

    const status = statusMap[exception.code] ?? HttpStatus.INTERNAL_SERVER_ERROR;

    this.logger.error(`Prisma error ${exception.code}: ${exception.message}`);

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      error: this.getErrorMessage(exception.code),
    });
  }

  private getErrorMessage(code: string): string {
    const messages: Record<string, string> = {
      P2002: 'Resource already exists',
      P2025: 'Resource not found',
      P2003: 'Invalid reference',
      P2014: 'Invalid relation',
    };
    return messages[code] ?? 'Database error';
  }
}

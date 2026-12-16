import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';

/**
 * Filtro global de excepciones sanitizado (RF-019, CTL-014).
 * Nunca expone stack traces, consultas SQL ni secretos en la respuesta HTTP.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const errorId = randomUUID();
    const timestamp = new Date().toISOString();
    const path = request?.originalUrl ?? request?.url ?? '/';

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = 'Error interno del servidor. Consulte el identificador de error.';
    let details: Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
        code = this.statusToCode(statusCode);
      } else if (body && typeof body === 'object') {
        const record = body as Record<string, unknown>;
        code = typeof record.code === 'string' ? record.code : this.statusToCode(statusCode);
        if (typeof record.message === 'string') {
          message = record.message;
        } else if (Array.isArray(record.message)) {
          message = record.message.join('; ');
        }
        if (record.details && typeof record.details === 'object') {
          details = record.details as Record<string, unknown>;
        }
      }
    }

    // Log JSON estructurado sin credenciales ni secretos
    const logEntry = {
      level: statusCode >= 500 ? 'error' : 'warn',
      errorId,
      statusCode,
      code,
      path,
      method: request?.method,
      timestamp,
    };
    if (process.env.NODE_ENV !== 'test') {
      console.error(JSON.stringify(logEntry));
    }

    response.status(statusCode).json({
      errorId,
      statusCode,
      code,
      message,
      timestamp,
      path,
      ...(details ? { details } : {}),
    });
  }

  private statusToCode(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'UNPROCESSABLE_ENTITY';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'TOO_MANY_REQUESTS';
      default:
        return 'INTERNAL_SERVER_ERROR';
    }
  }
}

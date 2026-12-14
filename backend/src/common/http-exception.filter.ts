import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  code?: string;
  details?: unknown;
}

/**
 * Single error format for every endpoint. Unexpected errors are logged with
 * context and returned as a generic message (no internals leak to clients).
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpError');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let body: ErrorBody;
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      const r = typeof raw === 'string' ? { message: raw } : (raw as Record<string, unknown>);
      const msg = r.message;
      body = {
        statusCode: status,
        error: typeof r.error === 'string' ? r.error : exception.name,
        message: Array.isArray(msg) ? msg.join('. ') : typeof msg === 'string' ? msg : exception.message,
        ...(typeof r.code === 'string' ? { code: r.code } : {}),
        ...(r.details !== undefined ? { details: r.details } : {}),
      };
      if (status >= 500) this.logger.error(`${req.method} ${req.url} -> ${status}`, exception.stack);
    } else {
      body = {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'Internal Server Error',
        message: 'Something went wrong. Please try again.',
      };
      this.logger.error(
        `${req.method} ${req.url} -> 500`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }
    res.status(body.statusCode).json(body);
  }
}

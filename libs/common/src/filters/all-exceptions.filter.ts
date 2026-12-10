import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/** The one error body both services return (US-1.3, NFR-R2). */
export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string[];
  path: string;
  timestamp: string;
}

/**
 * Oracle errors that must not reach the client as a 500 with a stack trace.
 * The contract keeps the message in Bahasa Indonesia and the status honest.
 */
const ORACLE_ERRORS: Record<string, { status: number; message: string }> = {
  'ORA-00001': { status: HttpStatus.CONFLICT, message: 'Data sudah ada' },
  'ORA-12170': { status: HttpStatus.SERVICE_UNAVAILABLE, message: 'Database tidak tersedia' },
  'ORA-12514': { status: HttpStatus.SERVICE_UNAVAILABLE, message: 'Database tidak tersedia' },
  'ORA-12541': { status: HttpStatus.SERVICE_UNAVAILABLE, message: 'Database tidak tersedia' },
};

/** 400 -> "Bad Request", so `error` is the English reason phrase. */
function reasonPhrase(status: number): string {
  const name = HttpStatus[status];
  if (typeof name !== 'string') return 'Error';
  return name
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function toMessageArray(message: unknown, fallback: string): string[] {
  if (Array.isArray(message)) return message.map((item) => toIndonesian(String(item)));
  if (typeof message === 'string' && message.length > 0) return [toIndonesian(message)];
  return [fallback];
}

/**
 * The envelope keeps its messages in Bahasa Indonesia. class-validator,
 * however, writes its own `whitelistValidation` text in English
 * ("property email should not exist"). Translate that one up here, so no
 * English rule text can leak into a response body.
 */
function toIndonesian(message: string): string {
  const unknownField = /^property\s+(\S+)\s+should not exist$/.exec(message.trim());
  if (unknownField) return `field ${unknownField[1]} tidak dikenal`;
  return message;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    // originalUrl keeps the /api prefix: req.url has it stripped by the router.
    const body = this.toBody(exception, request.originalUrl ?? request.url ?? '');
    const error = exception instanceof Error ? exception : undefined;

    if (body.statusCode >= 500) {
      this.logger.error(
        `${request.method} ${body.path} -> ${body.statusCode}`,
        error?.stack ?? String(exception),
      );
    } else {
      this.logger.warn(`${request.method} ${body.path} -> ${body.statusCode}`);
    }

    response.status(body.statusCode).json(body);
  }

  /** Public so the unit test can check the mapping without a live server. */
  toBody(exception: unknown, path: string): ApiErrorBody {
    const timestamp = new Date().toISOString();
    const base = (statusCode: number, message: string[]): ApiErrorBody => ({
      statusCode,
      error: reasonPhrase(statusCode),
      message,
      path,
      timestamp,
    });

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const fallback = exception.message || reasonPhrase(status);
      const message =
        typeof payload === 'string'
          ? toMessageArray(payload, fallback)
          : toMessageArray((payload as { message?: unknown }).message, fallback);
      return base(status, message);
    }

    const raw = exception instanceof Error ? exception.message : String(exception);
    const ora = /ORA-(\d{5})/.exec(raw);
    if (ora) {
      const known = ORACLE_ERRORS[`ORA-${ora[1]}`];
      if (known) return base(known.status, [known.message]);
    }

    // Anything unrecognised becomes a generic 500: no stack trace leaves the box.
    return base(HttpStatus.INTERNAL_SERVER_ERROR, ['Terjadi kesalahan pada server']);
  }
}

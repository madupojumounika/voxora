import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';

export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONSENT_REQUIRED'
  | 'QUOTA_EXCEEDED'
  | 'MODERATION_BLOCKED'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  status: number;
  code: ErrorCode;
  retryable: boolean;
  details?: unknown;

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    retryable = false,
    details?: unknown
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.details = details;
  }
}

export function createCorrelationId(): string {
  return `req_${crypto.randomBytes(8).toString('hex')}`;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const correlationId = createCorrelationId();

  if (err instanceof AppError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        correlation_id: correlationId,
        retryable: err.retryable,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof MulterError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message:
          err.code === 'LIMIT_FILE_SIZE'
            ? 'Uploaded file exceeds the maximum allowed size limit.'
            : `Upload error: ${err.message}`,
        correlation_id: correlationId,
        retryable: false,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Please check the highlighted fields and try again.',
        correlation_id: correlationId,
        retryable: false,
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
    return;
  }

  const errMsg = err instanceof Error ? err.message : String(err);
  const errName = err instanceof Error ? err.name : 'UnknownError';
  console.error(
    `[${correlationId}] Unhandled server error (${errName}):`,
    err instanceof Error && err.stack ? err.stack : errMsg
  );

  const isDbConnectionError =
    /Mongo|buffering timed out|ECONNREFUSED|ServerSelectionError/i.test(`${errName} ${errMsg}`);

  if (isDbConnectionError) {
    res.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message:
          'Database is unreachable. Make sure MongoDB is running locally (or check MONGODB_URI in backend/.env) and try again.',
        correlation_id: correlationId,
        retryable: true,
      },
    });
    return;
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong on our end. Your draft is safe; please try again.',
      correlation_id: correlationId,
      retryable: true,
    },
  });
}

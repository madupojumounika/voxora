import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errorHandler.js';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
  keyPrefix: string;
}

export function createRateLimiter(options: RateLimitOptions) {
  const hits = new Map<string, number[]>();

  return (req: Request, _res: Response, next: NextFunction): void => {
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const identity = req.auth?.userId || req.ip || 'anonymous';
    const key = `${options.keyPrefix}:${identity}`;

    const recent = (hits.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= options.max) {
      next(
        new AppError(
          429,
          'QUOTA_EXCEEDED',
          options.message || 'Too many requests right now. Please wait a moment and try again.',
          true
        )
      );
      return;
    }

    recent.push(now);
    hits.set(key, recent);

    if (hits.size > 5000) {
      for (const [k, list] of hits.entries()) {
        const filtered = list.filter((ts) => ts > cutoff);
        if (filtered.length === 0) {
          hits.delete(k);
        } else {
          hits.set(k, filtered);
        }
      }
    }

    next();
  };
}

import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../models/index.js';
import { recordAuditEvent } from '../services/auditService.js';
import { AppError } from './errorHandler.js';

export function requireRole(...allowedRoles: UserRole[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      await recordAuditEvent({
        schoolId: req.auth.schoolId,
        actorId: req.auth.userId,
        action: 'rbac.access_denied',
        resourceType: 'api_route',
        metadata: {
          role: req.auth.role,
          requiredRoles: allowedRoles,
          path: req.originalUrl,
        },
      });
      next(
        new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to access this resource.'
        )
      );
      return;
    }

    next();
  };
}

export async function requireConsent(req: Request, _res: Response, next: NextFunction): Promise<void> {
  if (!req.auth) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
    return;
  }

  if (req.auth.role === 'student' && req.auth.consentStatus !== 'granted') {
    next(
      new AppError(
        403,
        'CONSENT_REQUIRED',
        'Guardian or school consent must be acknowledged before starting voice or AI practice.'
      )
    );
    return;
  }

  next();
}

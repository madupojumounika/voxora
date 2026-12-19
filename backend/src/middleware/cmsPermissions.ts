import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errorHandler.js';
import { recordAuditEvent } from '../services/auditService.js';

export type CmsPermission =
  | 'pages'
  | 'services'
  | 'blog'
  | 'careers'
  | 'clients'
  | 'testimonials'
  | 'faqs'
  | 'legal'
  | 'media'
  | 'enquiries'
  | 'settings'
  | 'publish';

export function hasCmsPermission(req: Request, permission: CmsPermission): boolean {
  if (!req.auth) return false;
  if (req.auth.role === 'platform_admin') return true;
  if (req.auth.role !== 'content_admin') return false;
  return req.auth.cmsPermissions.includes(permission);
}

export function requireCmsPermission(...required: CmsPermission[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
      return;
    }

    if (req.auth.role === 'platform_admin') {
      next();
      return;
    }

    if (req.auth.role !== 'content_admin') {
      await recordAuditEvent({
        schoolId: req.auth.schoolId,
        actorId: req.auth.userId,
        action: 'rbac.access_denied',
        resourceType: 'cms_route',
        metadata: { role: req.auth.role, path: req.originalUrl },
      });
      next(new AppError(403, 'FORBIDDEN', 'CMS administrative privileges required.'));
      return;
    }

    const missing = required.filter((perm) => !req.auth!.cmsPermissions.includes(perm));
    if (missing.length > 0) {
      await recordAuditEvent({
        actorId: req.auth.userId,
        action: 'rbac.cms_permission_denied',
        resourceType: 'cms_route',
        metadata: { missingPermissions: missing, path: req.originalUrl },
      });
      next(
        new AppError(
          403,
          'FORBIDDEN',
          `Missing required CMS permission(s): ${missing.join(', ')}.`
        )
      );
      return;
    }

    next();
  };
}

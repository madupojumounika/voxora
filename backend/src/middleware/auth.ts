import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, type ConsentStatus, type GradeBand, type UserRole } from '../models/index.js';
import { AppError } from './errorHandler.js';

export interface AuthContext {
  userId: string;
  schoolId: string | null;
  role: UserRole;
  displayName: string;
  gradeBand?: GradeBand;
  consentStatus: ConsentStatus;
  onboardingCompleted: boolean;
  cmsPermissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

interface JwtPayload {
  sub: string;
  role: UserRole;
  tv?: number;
}

export function signAuthToken(userId: string, role: UserRole, tokenVersion = 0): string {
  return jwt.sign({ sub: userId, role, tv: tokenVersion }, env.jwtSecret, { expiresIn: '7d' });
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const cookieToken = req.cookies?.k12_token as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Please sign in to access this studio.');
    }

    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    const user = await User.findById(decoded.sub).select('-passwordHash');
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Session expired. Please sign in again.');
    }
    if (user.status === 'suspended') {
      throw new AppError(403, 'FORBIDDEN', 'This account is currently suspended. Contact your school admin.');
    }
    if (typeof decoded.tv === 'number' && decoded.tv !== (user.tokenVersion ?? 0)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Your session was revoked by an administrator. Please sign in again.');
    }

    req.auth = {
      userId: user._id.toString(),
      schoolId: user.schoolId ? user.schoolId.toString() : null,
      role: user.role,
      displayName: user.displayName,
      gradeBand: user.gradeBand,
      consentStatus: user.consentStatus,
      onboardingCompleted: user.onboardingCompleted,
      cmsPermissions: Array.isArray(user.cmsPermissions) ? user.cmsPermissions : [],
    };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired session. Please sign in again.'));
  }
}

import bcrypt from 'bcryptjs';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, signAuthToken } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import {
  Classroom,
  ClassMembership,
  School,
  UsageQuota,
  User,
} from '../../models/index.js';
import { ensureSeedIfEmpty } from '../../seed/seedData.js';
import { recordAuditEvent } from '../../services/auditService.js';
import { hashInviteCode } from '../../utils/crypto.js';

export const authRouter = Router();

const authRateLimiter = createRateLimiter({
  keyPrefix: 'auth',
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(4),
});

async function verifyPassword(plainText: string, storedHash: string | undefined): Promise<boolean> {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.startsWith('$2')) {
    return false;
  }
  try {
    return await bcrypt.compare(plainText, storedHash);
  } catch {
    return false;
  }
}

authRouter.post('/login', authRateLimiter, validateBody(LoginSchema), async (req, res, next) => {
  try {
    await ensureSeedIfEmpty();
    const { email, password } = req.body as z.infer<typeof LoginSchema>;
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      await recordAuditEvent({
        schoolId: user?.schoolId?.toString() || null,
        actorId: user?._id?.toString() || null,
        action: 'auth.login_failed',
        resourceType: 'auth',
        metadata: { reason: 'invalid_credentials' },
      });
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password.');
    }

    if (user.status === 'suspended') {
      throw new AppError(403, 'FORBIDDEN', 'This account is suspended. Please contact your school admin.');
    }

    const token = signAuthToken(user._id.toString(), user.role, user.tokenVersion ?? 0);
    res.cookie('k12_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    await recordAuditEvent({
      schoolId: user.schoolId?.toString() || null,
      actorId: user._id.toString(),
      action: 'auth.login_success',
      resourceType: 'auth',
      metadata: { role: user.role },
    });

    const school =
      user.schoolId && mongoose.isValidObjectId(user.schoolId)
        ? await School.findById(user.schoolId)
        : null;
    res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        displayName: user.displayName,
        gradeBand: user.gradeBand,
        locale: user.locale,
        language: user.language,
        learningGoal: user.learningGoal,
        onboardingCompleted: user.onboardingCompleted,
        consentStatus: user.consentStatus,
        schoolId: user.schoolId,
        schoolName: school?.name || null,
        cmsPermissions: user.cmsPermissions || [],
      },
    });
  } catch (err) {
    next(err);
  }
});

const RegisterSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6),
  displayName: z.string().trim().min(2).max(80),
  role: z.enum(['student', 'teacher', 'school_admin']).default('student'),
  inviteCode: z.string().optional(),
  schoolName: z.string().trim().min(2).max(120).optional(),
  countryCode: z.string().trim().length(2).optional(),
});

authRouter.post('/register', authRateLimiter, validateBody(RegisterSchema), async (req, res, next) => {
  try {
    await ensureSeedIfEmpty();
    const body = req.body as z.infer<typeof RegisterSchema>;
    const existing = await User.findOne({ email: body.email.toLowerCase() });
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'An account with this email already exists.');
    }

    let schoolId = null;
    let schoolName: string | null = null;
    let gradeBand: 'upper_primary' | 'lower_secondary' | 'upper_secondary' | undefined = 'lower_secondary';
    let classroomId = null;

    if (body.role === 'school_admin') {
      if (!body.schoolName) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'School or Institution Name is required when creating a School Admin workspace.'
        );
      }
      const createdSchool = await School.create({
        name: body.schoolName,
        countryCode: (body.countryCode || 'US').toUpperCase(),
        status: 'pilot',
      });
      await UsageQuota.create({ schoolId: createdSchool._id });
      schoolId = createdSchool._id;
      schoolName = createdSchool.name;
      gradeBand = undefined;
      await recordAuditEvent({
        schoolId: createdSchool._id.toString(),
        action: 'school.created',
        resourceType: 'school',
        resourceId: createdSchool._id.toString(),
        metadata: { via: 'self_service_signup', countryCode: createdSchool.countryCode },
      });
    } else if (body.inviteCode && body.inviteCode.trim()) {
      const codeHash = hashInviteCode(body.inviteCode);
      const classroom = await Classroom.findOne({
        inviteCodeHash: codeHash,
        archivedAt: null,
      });
      if (!classroom || classroom.inviteExpiresAt < new Date()) {
        throw new AppError(400, 'VALIDATION_ERROR', 'This class invite code is invalid or expired.');
      }
      schoolId = classroom.schoolId;
      gradeBand = classroom.gradeBand;
      classroomId = classroom._id;
    } else {
      const defaultSchool = await School.findOne({ status: { $nin: ['suspended', 'archived'] } });
      schoolId = defaultSchool?._id || null;
      schoolName = defaultSchool?.name || null;
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await User.create({
      schoolId,
      email: body.email.toLowerCase(),
      passwordHash,
      role: body.role,
      displayName: body.displayName,
      gradeBand,
      onboardingCompleted: body.role === 'teacher' || body.role === 'school_admin',
      consentStatus: body.role === 'teacher' || body.role === 'school_admin' ? 'granted' : 'pending',
    });

    if (classroomId && body.role === 'student') {
      await ClassMembership.create({
        classroomId,
        studentId: user._id,
        status: 'active',
      });
    }

    const token = signAuthToken(user._id.toString(), user.role, user.tokenVersion ?? 0);
    res.cookie('k12_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    await recordAuditEvent({
      schoolId: schoolId?.toString() || null,
      actorId: user._id.toString(),
      action: 'auth.registered',
      resourceType: 'user',
      resourceId: user._id.toString(),
      metadata: { role: user.role, joinedViaCode: Boolean(classroomId) },
    });

    res.status(201).json({
      token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        displayName: user.displayName,
        gradeBand: user.gradeBand,
        onboardingCompleted: user.onboardingCompleted,
        consentStatus: user.consentStatus,
        schoolId: user.schoolId,
        schoolName,
      },
    });
  } catch (err) {
    next(err);
  }
});

const JoinCodeSchema = z.object({
  inviteCode: z.string().min(4).max(20),
});

authRouter.post('/join-code', requireAuth, validateBody(JoinCodeSchema), async (req, res, next) => {
  try {
    const { inviteCode } = req.body as z.infer<typeof JoinCodeSchema>;
    const classroom = await Classroom.findOne({
      inviteCodeHash: hashInviteCode(inviteCode),
      archivedAt: null,
    });
    if (!classroom || classroom.inviteExpiresAt < new Date()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'This class invite code is invalid or expired.');
    }

    await ClassMembership.findOneAndUpdate(
      { classroomId: classroom._id, studentId: req.auth!.userId },
      { status: 'active', joinedAt: new Date() },
      { upsert: true, new: true }
    );

    await User.findByIdAndUpdate(req.auth!.userId, {
      schoolId: classroom.schoolId,
      gradeBand: classroom.gradeBand,
    });

    res.json({
      joined: true,
      classroom: {
        id: classroom._id,
        name: classroom.name,
        gradeBand: classroom.gradeBand,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie('k12_token');
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth!.userId).select('-passwordHash');
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'User not found.');
    }
    const school = user.schoolId ? await School.findById(user.schoolId) : null;
    const memberships = await ClassMembership.find({
      studentId: user._id,
      status: 'active',
    }).populate('classroomId', 'name gradeBand');

    res.json({
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        displayName: user.displayName,
        gradeBand: user.gradeBand,
        locale: user.locale,
        language: user.language,
        learningGoal: user.learningGoal,
        onboardingCompleted: user.onboardingCompleted,
        consentStatus: user.consentStatus,
        schoolId: user.schoolId,
        schoolName: school?.name || null,
        cmsPermissions: user.cmsPermissions || [],
      },
      school,
      classes: memberships.map((m) => m.classroomId),
    });
  } catch (err) {
    next(err);
  }
});

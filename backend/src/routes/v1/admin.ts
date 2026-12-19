import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { getDbStatus } from '../../config/db.js';
import { env } from '../../config/env.js';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import {
  Activity,
  ArgumentDraft,
  AuditEvent,
  Classroom,
  DeletionRequest,
  ModerationEvent,
  PracticeSession,
  RubricVersion,
  School,
  Submission,
  UsageQuota,
  User,
} from '../../models/index.js';
import { evaluateFormativeAttempt } from '../../services/aiGateway.js';
import { recordAuditEvent } from '../../services/auditService.js';
import { runRetentionPurge } from '../../services/retentionService.js';
import { deletePrivateAudio } from '../../services/storageService.js';
import { hashInviteCode } from '../../utils/crypto.js';

export const adminRouter = Router();

// ---------------- SCHOOL ADMIN (TENANT-SCOPED) ----------------
adminRouter.get('/school/overview', requireAuth, requireRole('school_admin'), async (req, res, next) => {
  try {
    if (!req.auth!.schoolId) {
      throw new AppError(400, 'VALIDATION_ERROR', 'School admin is not assigned to a school.');
    }
    const schoolId = req.auth!.schoolId;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [
      school,
      users,
      classrooms,
      quota,
      auditEvents,
      safetyAlerts,
      activities,
      deletionRequests,
      totalSessions,
      activeLearnerIds,
    ] = await Promise.all([
      School.findById(schoolId),
      User.find({ schoolId }).select('-passwordHash').sort({ createdAt: -1 }),
      Classroom.find({ schoolId, archivedAt: null })
        .populate('teacherId', 'displayName email')
        .sort({ createdAt: -1 }),
      UsageQuota.findOne({ schoolId }),
      AuditEvent.find({ schoolId }).sort({ createdAt: -1 }).limit(200),
      ModerationEvent.find({ schoolId, severityTier: { $gte: 3 } }).sort({ createdAt: -1 }).limit(30),
      Activity.find({ publishedStatus: 'published' }).sort({ createdAt: -1 }),
      DeletionRequest.find({ schoolId }).sort({ createdAt: -1 }).limit(30),
      PracticeSession.countDocuments({ schoolId }),
      PracticeSession.distinct('studentId', { schoolId, startedAt: { $gte: thirtyDaysAgo } }),
    ]);

    res.json({
      school,
      users,
      classrooms,
      quota,
      auditEvents,
      safetyAlerts,
      activities,
      deletionRequests,
      totalSessions,
      activeLearners: activeLearnerIds.length,
    });
  } catch (err) {
    next(err);
  }
});

const SchoolSettingsSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  locale: z.string().min(2).max(20).optional(),
  timezone: z.string().min(2).max(50).optional(),
  audioRetentionDays: z.number().int().min(1).max(90).optional(),
  enabledDebateFormats: z.array(z.string()).min(1).optional(),
  gradeLabelMap: z.record(z.enum(['upper_primary', 'lower_secondary', 'upper_secondary'])).optional(),
});

adminRouter.patch(
  '/school/settings',
  requireAuth,
  requireRole('school_admin'),
  validateBody(SchoolSettingsSchema),
  async (req, res, next) => {
    try {
      if (!req.auth!.schoolId) {
        throw new AppError(400, 'VALIDATION_ERROR', 'No school tenant assigned.');
      }
      const school = await School.findByIdAndUpdate(req.auth!.schoolId, req.body, { new: true });
      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'school.settings_updated',
        resourceType: 'school',
        resourceId: req.auth!.schoolId,
        metadata: req.body as Record<string, unknown>,
      });
      res.json({ school });
    } catch (err) {
      next(err);
    }
  }
);

const InviteSchoolUserSchema = z.object({
  displayName: z.string().min(2).max(80),
  email: z.string().email(),
  role: z.enum(['teacher', 'student']),
  gradeBand: z.enum(['upper_primary', 'lower_secondary', 'upper_secondary']).optional(),
  temporaryPassword: z.string().min(6).default('Welcome123!'),
});

adminRouter.post(
  '/school/users/invite',
  requireAuth,
  requireRole('school_admin'),
  validateBody(InviteSchoolUserSchema),
  async (req, res, next) => {
    try {
      if (!req.auth!.schoolId) {
        throw new AppError(400, 'VALIDATION_ERROR', 'No school tenant assigned.');
      }
      const body = req.body as z.infer<typeof InviteSchoolUserSchema>;
      const exists = await User.findOne({ email: body.email.toLowerCase() });
      if (exists) {
        throw new AppError(409, 'CONFLICT', 'A user with this email already exists.');
      }

      const school = await School.findById(req.auth!.schoolId);
      const passwordHash = await bcrypt.hash(body.temporaryPassword, 10);
      const user = await User.create({
        schoolId: req.auth!.schoolId,
        email: body.email.toLowerCase(),
        passwordHash,
        role: body.role,
        displayName: body.displayName,
        gradeBand: body.gradeBand || 'lower_secondary',
        locale: school?.locale || 'en-US',
        onboardingCompleted: body.role === 'teacher',
        consentStatus: body.role === 'teacher' ? 'granted' : 'pending',
      });

      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'user.invited',
        resourceType: 'user',
        resourceId: user._id.toString(),
        metadata: { role: user.role, gradeBand: user.gradeBand },
      });

      res.status(201).json({
        user: {
          _id: user._id,
          displayName: user.displayName,
          email: user.email,
          role: user.role,
          gradeBand: user.gradeBand,
          status: user.status,
          consentStatus: user.consentStatus,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const UserRoleSchema = z.object({
  role: z.enum(['student', 'teacher']),
  reason: z.string().min(2).max(200).default('Role updated by administrator'),
});

adminRouter.patch(
  '/school/users/:userId/role',
  requireAuth,
  requireRole('school_admin', 'platform_admin'),
  validateBody(UserRoleSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof UserRoleSchema>;
      const target = await User.findById(req.params.userId);
      if (!target) {
        throw new AppError(404, 'NOT_FOUND', 'User not found.');
      }
      if (
        req.auth!.role === 'school_admin' &&
        target.schoolId?.toString() !== req.auth!.schoolId
      ) {
        throw new AppError(403, 'FORBIDDEN', 'Cannot modify users outside your school tenant.');
      }
      if (
        target.role === 'school_admin' ||
        target.role === 'content_admin' ||
        target.role === 'platform_admin'
      ) {
        throw new AppError(403, 'FORBIDDEN', 'Administrator roles cannot be reassigned from this route.');
      }

      const prevRole = target.role;
      target.role = body.role;
      await target.save();

      await recordAuditEvent({
        schoolId: target.schoolId?.toString() || null,
        actorId: req.auth!.userId,
        action: 'user.role_changed',
        resourceType: 'user',
        resourceId: target._id.toString(),
        metadata: { previousRole: prevRole, newRole: body.role, reason: body.reason },
      });

      res.json({ user: { id: target._id, role: target.role } });
    } catch (err) {
      next(err);
    }
  }
);

const UserStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
  reason: z.string().min(2).max(200).default('Admin policy action'),
});

adminRouter.patch(
  '/school/users/:userId/status',
  requireAuth,
  requireRole('school_admin', 'platform_admin'),
  validateBody(UserStatusSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof UserStatusSchema>;
      const target = await User.findById(req.params.userId);
      if (!target) {
        throw new AppError(404, 'NOT_FOUND', 'User not found.');
      }
      if (
        req.auth!.role === 'school_admin' &&
        target.schoolId?.toString() !== req.auth!.schoolId
      ) {
        throw new AppError(403, 'FORBIDDEN', 'Cannot modify users outside your school tenant.');
      }

      if (
        (target.role === 'platform_admin' || target.role === 'content_admin') &&
        req.auth!.role !== 'platform_admin'
      ) {
        throw new AppError(403, 'FORBIDDEN', 'Cannot suspend a platform or content administrator.');
      }
      if (target._id.toString() === req.auth!.userId && body.status === 'suspended') {
        throw new AppError(400, 'VALIDATION_ERROR', 'You cannot suspend your own active admin account.');
      }

      const prevStatus = target.status;
      target.status = body.status;
      if (body.status === 'suspended') {
        target.tokenVersion = (target.tokenVersion ?? 0) + 1;
      }
      await target.save();

      await recordAuditEvent({
        schoolId: target.schoolId?.toString() || null,
        actorId: req.auth!.userId,
        action: body.status === 'suspended' ? 'user.suspended' : 'user.reactivated',
        resourceType: 'user',
        resourceId: target._id.toString(),
        metadata: { previousStatus: prevStatus, newStatus: body.status, reason: body.reason },
      });

      res.json({ user: { id: target._id, status: target.status } });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post(
  '/school/classes/:classId/rotate-code',
  requireAuth,
  requireRole('school_admin'),
  async (req, res, next) => {
    try {
      const classroom = await Classroom.findById(req.params.classId);
      if (!classroom) {
        throw new AppError(404, 'NOT_FOUND', 'Classroom not found.');
      }
      if (classroom.schoolId.toString() !== req.auth!.schoolId) {
        throw new AppError(403, 'FORBIDDEN', 'Cannot reset invite codes outside your school.');
      }

      const plainCode = `K12-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      classroom.inviteCodeHash = hashInviteCode(plainCode);
      classroom.inviteCodeHint = plainCode;
      classroom.inviteExpiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      await classroom.save();

      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'class.invite_rotated',
        resourceType: 'classroom',
        resourceId: classroom._id.toString(),
        metadata: { newExpiry: classroom.inviteExpiresAt.toISOString(), byAdmin: true },
      });

      res.json({ inviteCode: plainCode, inviteExpiresAt: classroom.inviteExpiresAt });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.patch(
  '/school/activities/:activityId/visibility',
  requireAuth,
  requireRole('school_admin'),
  async (req, res, next) => {
    try {
      const activity = await Activity.findById(req.params.activityId);
      if (!activity) {
        throw new AppError(404, 'NOT_FOUND', 'Activity not found.');
      }
      const schoolIdStr = req.auth!.schoolId!;
      const isHidden = activity.hiddenBySchoolIds.some((id) => id.toString() === schoolIdStr);
      if (isHidden) {
        activity.hiddenBySchoolIds = activity.hiddenBySchoolIds.filter(
          (id) => id.toString() !== schoolIdStr
        );
      } else {
        activity.hiddenBySchoolIds.push(new mongoose.Types.ObjectId(schoolIdStr));
      }
      await activity.save();

      await recordAuditEvent({
        schoolId: schoolIdStr,
        actorId: req.auth!.userId,
        action: 'school.activity_visibility_updated',
        resourceType: 'activity',
        resourceId: activity._id.toString(),
        metadata: { hidden: !isHidden },
      });

      res.json({ activityId: activity._id, hidden: !isHidden });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/school/audit-export', requireAuth, requireRole('school_admin'), async (req, res, next) => {
  try {
    const { action, resourceType, dateFrom, dateTo } = req.query as {
      action?: string;
      resourceType?: string;
      dateFrom?: string;
      dateTo?: string;
    };
    const filter: Record<string, unknown> = { schoolId: req.auth!.schoolId };
    if (action) filter.action = { $regex: action, $options: 'i' };
    if (resourceType) filter.resourceType = resourceType;
    if (dateFrom || dateTo) {
      const range: Record<string, Date> = {};
      if (dateFrom) range.$gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setUTCHours(23, 59, 59, 999);
        range.$lte = end;
      }
      filter.createdAt = range;
    }

    const events = await AuditEvent.find(filter).sort({ createdAt: -1 }).limit(500);
    const lines = [
      'id,action,resourceType,resourceId,createdAt',
      ...events.map(
        (e) =>
          `"${e._id}","${e.action}","${e.resourceType}","${e.resourceId || ''}","${e.createdAt.toISOString()}"`
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="school-audit-logs.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

// ---------------- PLATFORM ADMIN (GLOBAL) ----------------
adminRouter.get('/platform/overview', requireAuth, requireRole('platform_admin'), async (_req, res, next) => {
  try {
    const [schools, users, activities, moderationEvents, rubrics, quotas, auditEvents, deletionRequests] =
      await Promise.all([
        School.find().sort({ createdAt: -1 }),
        User.find().select('-passwordHash').populate('schoolId', 'name').sort({ createdAt: -1 }).limit(100),
        Activity.find().sort({ createdAt: -1 }),
        ModerationEvent.find().sort({ severityTier: -1, createdAt: -1 }).limit(100),
        RubricVersion.find().sort({ createdAt: -1 }),
        UsageQuota.find().populate('schoolId', 'name status'),
        AuditEvent.find().sort({ createdAt: -1 }).limit(120),
        DeletionRequest.find().sort({ createdAt: -1 }).limit(30),
      ]);

    res.json({
      schools,
      users,
      activities,
      moderationEvents,
      rubrics,
      quotas,
      auditEvents,
      deletionRequests,
      systemHealth: {
        dbStatus: getDbStatus(),
        aiMode: env.openAiApiKey ? `openai:${env.openAiModel}` : 'deterministic-fallback',
        nodeEnv: env.nodeEnv,
      },
    });
  } catch (err) {
    next(err);
  }
});

const CreateSchoolSchema = z.object({
  name: z.string().min(2).max(120),
  countryCode: z.string().length(2),
  locale: z.string().default('en-US'),
  timezone: z.string().default('UTC'),
  audioRetentionDays: z.number().int().min(1).max(90).default(30),
  status: z.enum(['pilot', 'active', 'suspended', 'archived']).default('pilot'),
});

adminRouter.post(
  '/platform/schools',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(CreateSchoolSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof CreateSchoolSchema>;
      const school = await School.create(body);
      await UsageQuota.create({ schoolId: school._id });

      await recordAuditEvent({
        schoolId: school._id.toString(),
        actorId: req.auth!.userId,
        action: 'school.created',
        resourceType: 'school',
        resourceId: school._id.toString(),
        metadata: { countryCode: school.countryCode, status: school.status },
      });

      res.status(201).json({ school });
    } catch (err) {
      next(err);
    }
  }
);

const UpdateSchoolSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  countryCode: z.string().length(2).optional(),
  status: z.enum(['pilot', 'active', 'suspended', 'archived']).optional(),
  audioRetentionDays: z.number().int().min(1).max(90).optional(),
  locale: z.string().min(2).max(20).optional(),
  timezone: z.string().min(2).max(50).optional(),
});

adminRouter.patch(
  '/platform/schools/:id',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(UpdateSchoolSchema),
  async (req, res, next) => {
    try {
      const school = await School.findByIdAndUpdate(req.params.id, req.body, { new: true });
      if (!school) {
        throw new AppError(404, 'NOT_FOUND', 'School tenant not found.');
      }

      await recordAuditEvent({
        schoolId: school._id.toString(),
        actorId: req.auth!.userId,
        action: 'school.updated',
        resourceType: 'school',
        resourceId: school._id.toString(),
        metadata: req.body as Record<string, unknown>,
      });

      res.json({ school });
    } catch (err) {
      next(err);
    }
  }
);

const ProvisionContentAdminSchema = z.object({
  displayName: z.string().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8),
  cmsPermissions: z
    .array(
      z.enum([
        'pages',
        'services',
        'blog',
        'careers',
        'clients',
        'testimonials',
        'faqs',
        'legal',
        'media',
        'enquiries',
        'settings',
        'publish',
      ])
    )
    .min(1)
    .default(['pages', 'services', 'blog', 'careers', 'clients', 'testimonials', 'faqs', 'media', 'enquiries', 'publish']),
});

adminRouter.post(
  '/platform/content-admins',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(ProvisionContentAdminSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof ProvisionContentAdminSchema>;
      const existing = await User.findOne({ email: body.email.toLowerCase() });
      if (existing) {
        throw new AppError(409, 'CONFLICT', 'A user with this email already exists.');
      }

      const passwordHash = await bcrypt.hash(body.password, 10);
      const user = await User.create({
        schoolId: null,
        email: body.email.toLowerCase(),
        passwordHash,
        role: 'content_admin',
        displayName: body.displayName,
        onboardingCompleted: true,
        consentStatus: 'granted',
        cmsPermissions: body.cmsPermissions,
      });

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'user.content_admin_provisioned',
        resourceType: 'user',
        resourceId: user._id.toString(),
        metadata: { role: 'content_admin', cmsPermissions: body.cmsPermissions },
      });

      res.status(201).json({
        user: {
          _id: user._id,
          displayName: user.displayName,
          email: user.email,
          role: user.role,
          status: user.status,
          cmsPermissions: user.cmsPermissions,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const UpdateContentAdminSchema = z.object({
  cmsPermissions: z
    .array(
      z.enum([
        'pages',
        'services',
        'blog',
        'careers',
        'clients',
        'testimonials',
        'faqs',
        'legal',
        'media',
        'enquiries',
        'settings',
        'publish',
      ])
    )
    .min(1),
});

adminRouter.patch(
  '/platform/content-admins/:id',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(UpdateContentAdminSchema),
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        throw new AppError(404, 'NOT_FOUND', 'Content Admin user not found.');
      }
      const body = req.body as z.infer<typeof UpdateContentAdminSchema>;
      const target = await User.findById(req.params.id);
      if (!target || target.role !== 'content_admin') {
        throw new AppError(404, 'NOT_FOUND', 'Content Admin user not found.');
      }

      target.cmsPermissions = body.cmsPermissions;
      await target.save();

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'user.content_admin_updated',
        resourceType: 'user',
        resourceId: target._id.toString(),
        metadata: { cmsPermissions: body.cmsPermissions },
      });

      res.json({
        user: {
          _id: target._id,
          displayName: target.displayName,
          email: target.email,
          role: target.role,
          status: target.status,
          cmsPermissions: target.cmsPermissions,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const ProvisionSchoolAdminSchema = z.object({
  schoolId: z.string().min(8),
  displayName: z.string().min(2).max(80),
  email: z.string().email(),
  role: z.enum(['school_admin', 'teacher', 'student']).default('school_admin'),
  password: z.string().min(6).default('Welcome123!'),
});

adminRouter.post(
  '/platform/school-admins',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(ProvisionSchoolAdminSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof ProvisionSchoolAdminSchema>;
      const school = await School.findById(body.schoolId);
      if (!school) {
        throw new AppError(404, 'NOT_FOUND', 'Target school not found.');
      }
      const existing = await User.findOne({ email: body.email.toLowerCase() });
      if (existing) {
        throw new AppError(409, 'CONFLICT', 'A user with this email already exists.');
      }

      const passwordHash = await bcrypt.hash(body.password, 10);
      const user = await User.create({
        schoolId: school._id,
        email: body.email.toLowerCase(),
        passwordHash,
        role: body.role,
        displayName: body.displayName,
        locale: school.locale,
        onboardingCompleted: true,
        consentStatus: 'granted',
      });

      await recordAuditEvent({
        schoolId: school._id.toString(),
        actorId: req.auth!.userId,
        action: 'user.provisioned',
        resourceType: 'user',
        resourceId: user._id.toString(),
        metadata: { role: user.role },
      });

      res.status(201).json({
        user: {
          _id: user._id,
          displayName: user.displayName,
          email: user.email,
          role: user.role,
          status: user.status,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post(
  '/platform/users/:userId/revoke-sessions',
  requireAuth,
  requireRole('platform_admin'),
  async (req, res, next) => {
    try {
      const target = await User.findByIdAndUpdate(
        req.params.userId,
        { $inc: { tokenVersion: 1 } },
        { new: true }
      );
      if (!target) {
        throw new AppError(404, 'NOT_FOUND', 'User not found.');
      }

      await recordAuditEvent({
        schoolId: target.schoolId?.toString() || null,
        actorId: req.auth!.userId,
        action: 'auth.sessions_revoked',
        resourceType: 'user',
        resourceId: target._id.toString(),
        metadata: { tokenVersion: target.tokenVersion },
      });

      res.json({ ok: true, tokenVersion: target.tokenVersion });
    } catch (err) {
      next(err);
    }
  }
);

const CreateActivitySchema = z.object({
  type: z.enum(['speaking', 'argument_lab', 'ai_debate']),
  title: z.string().min(3).max(150),
  promptText: z.string().min(10).max(1000),
  scaffoldBullets: z.array(z.string()).default([]),
  gradeBand: z.enum(['upper_primary', 'lower_secondary', 'upper_secondary']),
  difficulty: z.enum(['starter', 'standard', 'challenge']).default('standard'),
  skillFocus: z.string().default('Structured Reasoning'),
  safetyCategory: z.string().default('general_classroom'),
  publishedStatus: z.enum(['draft', 'published', 'archived']).default('published'),
});

adminRouter.post(
  '/content/activities',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(CreateActivitySchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof CreateActivitySchema>;
      const rubric =
        (await RubricVersion.findOne({ gradeBand: body.gradeBand, status: 'published' })) ||
        (await RubricVersion.findOne({ status: 'published' }));

      if (!rubric) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Publish a rubric version before adding activities.');
      }

      const activity = await Activity.create({
        ...body,
        rubricVersionId: rubric._id,
      });

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: body.publishedStatus === 'published' ? 'content.published' : 'content.created',
        resourceType: 'activity',
        resourceId: activity._id.toString(),
        metadata: { gradeBand: body.gradeBand, safetyCategory: body.safetyCategory },
      });

      res.status(201).json({ activity });
    } catch (err) {
      next(err);
    }
  }
);

const UpdateActivitySchema = CreateActivitySchema.partial();

adminRouter.patch(
  '/content/activities/:id',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(UpdateActivitySchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof UpdateActivitySchema>;
      const activity = await Activity.findByIdAndUpdate(req.params.id, body, { new: true });
      if (!activity) {
        throw new AppError(404, 'NOT_FOUND', 'Activity not found.');
      }
      await recordAuditEvent({
        actorId: req.auth!.userId,
        action:
          body.publishedStatus === 'archived'
            ? 'content.archived'
            : body.publishedStatus === 'published'
              ? 'content.published'
              : 'content.updated',
        resourceType: 'activity',
        resourceId: activity._id.toString(),
        metadata: { publishedStatus: activity.publishedStatus },
      });
      res.json({ activity });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/moderation', requireAuth, requireRole('platform_admin'), async (req, res, next) => {
  try {
    const tier = req.query.tier ? Number(req.query.tier) : undefined;
    const status = req.query.status as string | undefined;
    const filter: Record<string, unknown> = {};
    if (tier) filter.severityTier = tier;
    if (status) filter.status = status;
    const events = await ModerationEvent.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ events });
  } catch (err) {
    next(err);
  }
});

const ResolveModerationSchema = z.object({
  id: z.string().min(8),
  status: z.enum(['resolved', 'escalated', 'dismissed', 'restrict_account']),
  resolutionNote: z.string().max(400).default('Reviewed by Platform Admin'),
});

adminRouter.patch(
  '/moderation',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(ResolveModerationSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof ResolveModerationSchema>;
      const finalStatus = body.status === 'restrict_account' ? 'resolved' : body.status;
      const event = await ModerationEvent.findByIdAndUpdate(
        body.id,
        {
          status: finalStatus,
          resolvedBy: req.auth!.userId,
          resolutionNote: body.resolutionNote,
        },
        { new: true }
      );
      if (!event) {
        throw new AppError(404, 'NOT_FOUND', 'Moderation event not found.');
      }

      let restrictedUserId: string | null = null;
      if (body.status === 'restrict_account' && event.sessionId) {
        const session = await PracticeSession.findById(event.sessionId);
        if (session) {
          await User.findByIdAndUpdate(session.studentId, {
            status: 'suspended',
            $inc: { tokenVersion: 1 },
          });
          restrictedUserId = session.studentId.toString();
          await recordAuditEvent({
            schoolId: event.schoolId?.toString() || null,
            actorId: req.auth!.userId,
            action: 'user.suspended',
            resourceType: 'user',
            resourceId: restrictedUserId,
            metadata: { reason: 'Moderation escalation restriction', moderationEventId: event._id.toString() },
          });
        }
      }

      await recordAuditEvent({
        schoolId: event.schoolId?.toString() || null,
        actorId: req.auth!.userId,
        action: body.status === 'escalated' ? 'moderation.escalated' : 'moderation.resolved',
        resourceType: 'moderation_event',
        resourceId: event._id.toString(),
        metadata: {
          severityTier: event.severityTier,
          resolution: body.status,
          restrictedUserId,
        },
      });

      res.json({ event, restrictedUserId });
    } catch (err) {
      next(err);
    }
  }
);

const CreateRubricSchema = z.object({
  versionCode: z.string().min(3).max(60),
  gradeBand: z.enum(['upper_primary', 'lower_secondary', 'upper_secondary']),
  status: z.enum(['draft', 'published']).default('published'),
});

adminRouter.post(
  '/rubrics',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(CreateRubricSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof CreateRubricSchema>;
      const template = await RubricVersion.findOne({ gradeBand: body.gradeBand });

      const rubric = await RubricVersion.create({
        versionCode: body.versionCode,
        gradeBand: body.gradeBand,
        status: body.status,
        dimensions: template?.dimensions || [],
      });

      if (body.status === 'published') {
        await recordAuditEvent({
          actorId: req.auth!.userId,
          action: 'rubric.published',
          resourceType: 'rubric_version',
          resourceId: rubric._id.toString(),
          metadata: { versionCode: rubric.versionCode, gradeBand: rubric.gradeBand },
        });
      }

      res.status(201).json({ rubric });
    } catch (err) {
      next(err);
    }
  }
);

const UpdateRubricDraftSchema = z.object({
  dimensions: z.array(
    z.object({
      key: z.enum(['delivery', 'structure', 'reasoning', 'evidence', 'rebuttal', 'respectful_communication']),
      label: z.string().min(2),
      category: z.enum(['delivery', 'content']),
      descriptors: z.object({
        Emerging: z.string().min(5),
        Developing: z.string().min(5),
        Proficient: z.string().min(5),
        Strong: z.string().min(5),
      }),
    })
  ),
});

adminRouter.patch(
  '/rubrics/:id',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(UpdateRubricDraftSchema),
  async (req, res, next) => {
    try {
      const rubric = await RubricVersion.findById(req.params.id);
      if (!rubric) {
        throw new AppError(404, 'NOT_FOUND', 'Rubric version not found.');
      }
      if (rubric.status !== 'draft') {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Published rubrics are immutable. Clone a draft version to edit descriptors.'
        );
      }
      const body = req.body as z.infer<typeof UpdateRubricDraftSchema>;
      rubric.dimensions = body.dimensions;
      await rubric.save();
      res.json({ rubric });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post(
  '/rubrics/:id/clone',
  requireAuth,
  requireRole('platform_admin'),
  async (req, res, next) => {
    try {
      const source = await RubricVersion.findById(req.params.id);
      if (!source) {
        throw new AppError(404, 'NOT_FOUND', 'Source rubric not found.');
      }
      const nextCode = `${source.versionCode}-draft-${Date.now().toString().slice(-4)}`;
      const cloned = await RubricVersion.create({
        versionCode: nextCode,
        gradeBand: source.gradeBand,
        status: 'draft',
        dimensions: source.dimensions,
      });
      res.status(201).json({ rubric: cloned });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.patch(
  '/rubrics/:id/publish',
  requireAuth,
  requireRole('platform_admin'),
  async (req, res, next) => {
    try {
      const rubric = await RubricVersion.findByIdAndUpdate(
        req.params.id,
        { status: 'published' },
        { new: true }
      );
      if (!rubric) {
        throw new AppError(404, 'NOT_FOUND', 'Rubric version not found.');
      }
      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'rubric.published',
        resourceType: 'rubric_version',
        resourceId: rubric._id.toString(),
        metadata: { versionCode: rubric.versionCode, gradeBand: rubric.gradeBand },
      });
      res.json({ rubric });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.patch(
  '/rubrics/:id/deprecate',
  requireAuth,
  requireRole('platform_admin'),
  async (req, res, next) => {
    try {
      const rubric = await RubricVersion.findByIdAndUpdate(
        req.params.id,
        { status: 'deprecated' },
        { new: true }
      );
      if (!rubric) {
        throw new AppError(404, 'NOT_FOUND', 'Rubric version not found.');
      }
      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'rubric.deprecated',
        resourceType: 'rubric_version',
        resourceId: rubric._id.toString(),
        metadata: { versionCode: rubric.versionCode },
      });
      res.json({ rubric });
    } catch (err) {
      next(err);
    }
  }
);

const TestRubricSchema = z.object({
  transcript: z.string().min(10).max(2500),
  mode: z.enum(['speaking', 'argument_lab', 'ai_debate']).default('speaking'),
  inputMode: z.enum(['audio', 'typed']).default('typed'),
});

adminRouter.post(
  '/rubrics/:id/test',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(TestRubricSchema),
  async (req, res, next) => {
    try {
      const rubric = await RubricVersion.findById(req.params.id);
      if (!rubric) {
        throw new AppError(404, 'NOT_FOUND', 'Rubric version not found.');
      }
      const body = req.body as z.infer<typeof TestRubricSchema>;
      const result = evaluateFormativeAttempt({
        mode: body.mode,
        inputMode: body.inputMode,
        transcript: body.transcript,
        audioDurationSec: body.inputMode === 'audio' ? 40 : null,
        gradeBand: rubric.gradeBand,
      });
      res.json({
        rubric: { id: rubric._id, versionCode: rubric.versionCode, gradeBand: rubric.gradeBand, status: rubric.status },
        evaluation: result.output,
        providerModel: result.providerModel,
        promptVersion: result.promptVersion,
      });
    } catch (err) {
      next(err);
    }
  }
);

const UpdateQuotaSchema = z.object({
  maxDailySessionsPerStudent: z.number().int().min(1).max(100),
  maxDailyAudioMinutesPerStudent: z.number().int().min(5).max(240).optional(),
  maxDailyLlmTokensPerStudent: z.number().int().min(2000).max(500000).optional(),
  maxMonthlyAudioMinutes: z.number().int().min(60).max(100000),
  maxMonthlyLlmTokens: z.number().int().min(10000).max(500000000),
});

adminRouter.patch(
  '/platform/quotas/:schoolId',
  requireAuth,
  requireRole('platform_admin'),
  validateBody(UpdateQuotaSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof UpdateQuotaSchema>;
      const quota = await UsageQuota.findOneAndUpdate(
        { schoolId: req.params.schoolId },
        body,
        { new: true, upsert: true }
      );

      await recordAuditEvent({
        schoolId: req.params.schoolId,
        actorId: req.auth!.userId,
        action: 'quota.updated',
        resourceType: 'usage_quota',
        resourceId: quota._id.toString(),
        metadata: body,
      });

      res.json({ quota });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post(
  '/platform/deletions/:id/execute',
  requireAuth,
  requireRole('platform_admin'),
  async (req, res, next) => {
    try {
      const delReq = await DeletionRequest.findById(req.params.id);
      if (!delReq) {
        throw new AppError(404, 'NOT_FOUND', 'Deletion request not found.');
      }

      const sessions = await PracticeSession.find({ studentId: delReq.targetUserId }).select('_id');
      const sessionIds = sessions.map((s) => s._id);
      const submissions = await Submission.find({ sessionId: { $in: sessionIds } });
      for (const sub of submissions) {
        if (sub.privateAudioKey) {
          await deletePrivateAudio(sub.privateAudioKey);
        }
      }

      await Promise.all([
        Submission.deleteMany({ sessionId: { $in: sessionIds } }),
        ArgumentDraft.deleteMany({ studentId: delReq.targetUserId }),
        PracticeSession.deleteMany({ studentId: delReq.targetUserId }),
        User.findByIdAndUpdate(delReq.targetUserId, {
          displayName: 'Deleted Learner',
          email: `deleted_${delReq.targetUserId}@redacted.local`,
          status: 'suspended',
          consentStatus: 'revoked',
          $inc: { tokenVersion: 1 },
        }),
      ]);

      delReq.status = 'completed';
      delReq.completedAt = new Date();
      await delReq.save();

      await recordAuditEvent({
        schoolId: delReq.schoolId?.toString() || null,
        actorId: req.auth!.userId,
        action: 'privacy.deletion_completed',
        resourceType: 'deletion_request',
        resourceId: delReq._id.toString(),
        metadata: { purgedSessionCount: sessionIds.length },
      });

      res.json({ deletionRequest: delReq, purgedSessionCount: sessionIds.length });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post(
  '/platform/retention-purge',
  requireAuth,
  requireRole('platform_admin'),
  async (req, res, next) => {
    try {
      const result = await runRetentionPurge(req.auth!.userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/platform/audit-export', requireAuth, requireRole('platform_admin'), async (req, res, next) => {
  try {
    const { action, resourceType, schoolId, dateFrom, dateTo } = req.query as {
      action?: string;
      resourceType?: string;
      schoolId?: string;
      dateFrom?: string;
      dateTo?: string;
    };
    const filter: Record<string, unknown> = {};
    if (action) filter.action = { $regex: action, $options: 'i' };
    if (resourceType) filter.resourceType = resourceType;
    if (schoolId) filter.schoolId = schoolId;
    if (dateFrom || dateTo) {
      const range: Record<string, Date> = {};
      if (dateFrom) range.$gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setUTCHours(23, 59, 59, 999);
        range.$lte = end;
      }
      filter.createdAt = range;
    }

    const events = await AuditEvent.find(filter).sort({ createdAt: -1 }).limit(1000);
    const lines = [
      'id,schoolId,action,resourceType,resourceId,createdAt',
      ...events.map(
        (e) =>
          `"${e._id}","${e.schoolId || ''}","${e.action}","${e.resourceType}","${e.resourceId || ''}","${e.createdAt.toISOString()}"`
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="platform-audit-logs.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

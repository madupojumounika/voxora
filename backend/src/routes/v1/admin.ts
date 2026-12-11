import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import {
  Activity,
  ArgumentDraft,
  AuditEvent,
  DeletionRequest,
  ModerationEvent,
  PracticeSession,
  RubricVersion,
  School,
  Submission,
  UsageQuota,
  User,
} from '../../models/index.js';
import { recordAuditEvent } from '../../services/auditService.js';
import { runRetentionPurge } from '../../services/retentionService.js';
import { deletePrivateAudio } from '../../services/storageService.js';

export const adminRouter = Router();

// ---------------- SCHOOL ADMIN (TENANT-SCOPED) ----------------
adminRouter.get('/school/overview', requireAuth, requireRole('school_admin'), async (req, res, next) => {
  try {
    if (!req.auth!.schoolId) {
      throw new AppError(400, 'VALIDATION_ERROR', 'School admin is not assigned to a school.');
    }
    const schoolId = req.auth!.schoolId;
    const [school, users, quota, auditEvents, safetyAlerts, activities] = await Promise.all([
      School.findById(schoolId),
      User.find({ schoolId }).select('-passwordHash').sort({ createdAt: -1 }),
      UsageQuota.findOne({ schoolId }),
      AuditEvent.find({ schoolId }).sort({ createdAt: -1 }).limit(50),
      ModerationEvent.find({ schoolId, severityTier: { $gte: 3 } }).sort({ createdAt: -1 }).limit(30),
      Activity.find({ publishedStatus: 'published' }).sort({ createdAt: -1 }),
    ]);

    const totalSessions = await PracticeSession.countDocuments({ schoolId });
    res.json({ school, users, quota, auditEvents, safetyAlerts, activities, totalSessions });
  } catch (err) {
    next(err);
  }
});

const SchoolSettingsSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  locale: z.string().min(2).max(20).optional(),
  timezone: z.string().min(2).max(50).optional(),
  audioRetentionDays: z.number().int().min(1).max(90).optional(),
  enabledDebateFormats: z.array(z.string()).optional(),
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

      const prevStatus = target.status;
      target.status = body.status;
      await target.save();

      await recordAuditEvent({
        schoolId: target.schoolId?.toString() || null,
        actorId: req.auth!.userId,
        action: body.status === 'suspended' ? 'user.suspended' : 'user.role_changed',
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
        activity.hiddenBySchoolIds.push(new (await import('mongoose')).Types.ObjectId(schoolIdStr));
      }
      await activity.save();
      res.json({ activityId: activity._id, hidden: !isHidden });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/school/audit-export', requireAuth, requireRole('school_admin'), async (req, res, next) => {
  try {
    const events = await AuditEvent.find({ schoolId: req.auth!.schoolId }).sort({ createdAt: -1 }).limit(500);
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
adminRouter.get('/platform/overview', requireAuth, requireRole('platform_admin'), async (req, res, next) => {
  try {
    const [schools, activities, moderationEvents, rubrics, quotas, auditEvents, deletionRequests] =
      await Promise.all([
        School.find().sort({ createdAt: -1 }),
        Activity.find().sort({ createdAt: -1 }),
        ModerationEvent.find().sort({ severityTier: -1, createdAt: -1 }).limit(100),
        RubricVersion.find().sort({ createdAt: -1 }),
        UsageQuota.find().populate('schoolId', 'name status'),
        AuditEvent.find().sort({ createdAt: -1 }).limit(80),
        DeletionRequest.find().sort({ createdAt: -1 }).limit(30),
      ]);

    res.json({
      schools,
      activities,
      moderationEvents,
      rubrics,
      quotas,
      auditEvents,
      deletionRequests,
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
  status: z.enum(['pilot', 'active', 'suspended']).default('pilot'),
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
      res.status(201).json({ school });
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

adminRouter.patch(
  '/content/activities/:id',
  requireAuth,
  requireRole('platform_admin'),
  async (req, res, next) => {
    try {
      const { publishedStatus } = req.body as { publishedStatus?: 'draft' | 'published' | 'archived' };
      const activity = await Activity.findByIdAndUpdate(
        req.params.id,
        { publishedStatus },
        { new: true }
      );
      if (!activity) {
        throw new AppError(404, 'NOT_FOUND', 'Activity not found.');
      }
      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: publishedStatus === 'archived' ? 'content.archived' : 'content.published',
        resourceType: 'activity',
        resourceId: activity._id.toString(),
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
    const filter = tier ? { severityTier: tier } : {};
    const events = await ModerationEvent.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ events });
  } catch (err) {
    next(err);
  }
});

const ResolveModerationSchema = z.object({
  id: z.string().min(8),
  status: z.enum(['resolved', 'escalated', 'dismissed']),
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
      const event = await ModerationEvent.findByIdAndUpdate(
        body.id,
        {
          status: body.status,
          resolvedBy: req.auth!.userId,
          resolutionNote: body.resolutionNote,
        },
        { new: true }
      );
      if (!event) {
        throw new AppError(404, 'NOT_FOUND', 'Moderation event not found.');
      }

      await recordAuditEvent({
        schoolId: event.schoolId?.toString() || null,
        actorId: req.auth!.userId,
        action: body.status === 'escalated' ? 'moderation.escalated' : 'moderation.resolved',
        resourceType: 'moderation_event',
        resourceId: event._id.toString(),
        metadata: { severityTier: event.severityTier, resolution: body.status },
      });

      res.json({ event });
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

adminRouter.get('/platform/audit-export', requireAuth, requireRole('platform_admin'), async (_req, res, next) => {
  try {
    const events = await AuditEvent.find().sort({ createdAt: -1 }).limit(1000);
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

import crypto from 'crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import {
  Activity,
  Assignment,
  ClassMembership,
  Classroom,
  FeedbackReport,
  PracticeSession,
  Submission,
} from '../../models/index.js';
import { recordAuditEvent } from '../../services/auditService.js';
import { hashInviteCode } from '../../utils/crypto.js';

export const teacherRouter = Router();

teacherRouter.use(requireAuth, requireRole('teacher'));

function generateInviteCode(): string {
  return `K12-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

teacherRouter.get('/classes', async (req, res, next) => {
  try {
    const classes = await Classroom.find({
      teacherId: req.auth!.userId,
      archivedAt: null,
    }).sort({ createdAt: -1 });

    const classIds = classes.map((c) => c._id);
    const memberships = await ClassMembership.find({
      classroomId: { $in: classIds },
      status: 'active',
    }).populate('studentId', 'displayName email gradeBand consentStatus status');

    const studentIds = memberships.map((m) => {
      const s = m.studentId as unknown as { _id: string };
      return s._id;
    });

    const assignments = await Assignment.find({
      classroomId: { $in: classIds },
    })
      .populate('activityId', 'title type gradeBand')
      .sort({ createdAt: -1 });

    const recentSessions = await PracticeSession.find({
      studentId: { $in: studentIds },
      status: 'completed',
    })
      .populate('studentId', 'displayName gradeBand')
      .populate('activityId', 'title type')
      .sort({ completedAt: -1 })
      .limit(25);

    const reports = await FeedbackReport.find({
      sessionId: { $in: recentSessions.map((s) => s._id) },
    });
    const reportBySession = new Map(reports.map((r) => [r.sessionId.toString(), r]));

    const submissionsMeta = await Submission.find({
      sessionId: { $in: recentSessions.map((s) => s._id) },
    }).select('sessionId inputMode');
    const audioSessions = submissionsMeta.filter((m) => m.inputMode === 'audio').length;
    const typedSessions = submissionsMeta.filter((m) => m.inputMode === 'typed').length;

    const assignmentSubmissionCounts = new Map<string, number>();
    for (const s of recentSessions) {
      if (s.assignmentId) {
        const key = s.assignmentId.toString();
        assignmentSubmissionCounts.set(key, (assignmentSubmissionCounts.get(key) || 0) + 1);
      }
    }

    const uniqueStudents = new Map<string, { consentStatus?: string }>();
    for (const m of memberships) {
      const stu = m.studentId as unknown as { _id?: { toString(): string }; consentStatus?: string };
      if (stu?._id) {
        uniqueStudents.set(stu._id.toString(), stu);
      }
    }
    const pendingConsentCount = Array.from(uniqueStudents.values()).filter(
      (s) => s.consentStatus !== 'granted'
    ).length;

    res.json({
      classes: classes.map((c) => ({
        ...c.toObject(),
        students: memberships
          .filter((m) => m.classroomId.toString() === c._id.toString())
          .map((m) => m.studentId),
      })),
      assignments: assignments.map((a) => ({
        ...a.toObject(),
        submissionCount: assignmentSubmissionCounts.get(a._id.toString()) || 0,
      })),
      submissions: recentSessions.map((s) => ({
        ...s.toObject(),
        feedbackReport: reportBySession.get(s._id.toString()) || null,
      })),
      analytics: {
        totalClasses: classes.length,
        totalStudents: uniqueStudents.size,
        pendingConsentCount,
        totalCompletedSessions: recentSessions.length,
        audioSessions,
        typedSessions,
      },
    });
  } catch (err) {
    next(err);
  }
});

const CreateClassSchema = z.object({
  name: z.string().min(2).max(100),
  gradeBand: z.enum(['upper_primary', 'lower_secondary', 'upper_secondary']),
});

teacherRouter.post('/classes', validateBody(CreateClassSchema), async (req, res, next) => {
  try {
    if (!req.auth!.schoolId) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Teacher account must belong to a school.');
    }
    const body = req.body as z.infer<typeof CreateClassSchema>;
    const plainCode = generateInviteCode();
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const classroom = await Classroom.create({
      schoolId: req.auth!.schoolId,
      teacherId: req.auth!.userId,
      name: body.name,
      gradeBand: body.gradeBand,
      inviteCodeHash: hashInviteCode(plainCode),
      inviteCodeHint: plainCode,
      inviteExpiresAt: expiresAt,
    });

    await recordAuditEvent({
      schoolId: req.auth!.schoolId,
      actorId: req.auth!.userId,
      action: 'class.created',
      resourceType: 'classroom',
      resourceId: classroom._id.toString(),
      metadata: { gradeBand: body.gradeBand },
    });

    res.status(201).json({ classroom, inviteCode: plainCode });
  } catch (err) {
    next(err);
  }
});

teacherRouter.post('/classes/:id/rotate-code', async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.id);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found.');
    }
    if (classroom.teacherId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only manage your own classes.');
    }

    const plainCode = generateInviteCode();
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
      metadata: { newExpiry: classroom.inviteExpiresAt.toISOString() },
    });

    res.json({ inviteCode: plainCode, inviteExpiresAt: classroom.inviteExpiresAt });
  } catch (err) {
    next(err);
  }
});

teacherRouter.delete('/classes/:classId/students/:studentId', async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.classId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found.');
    }
    if (classroom.teacherId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only manage rosters for your own classes.');
    }

    const updated = await ClassMembership.findOneAndUpdate(
      { classroomId: classroom._id, studentId: req.params.studentId, status: 'active' },
      { status: 'removed' },
      { new: true }
    );
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Active student enrollment not found in this classroom.');
    }

    await recordAuditEvent({
      schoolId: req.auth!.schoolId,
      actorId: req.auth!.userId,
      action: 'class.student_removed',
      resourceType: 'classroom',
      resourceId: classroom._id.toString(),
      metadata: { studentId: req.params.studentId },
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

teacherRouter.get('/classes/:classId/export', async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.classId);
    if (!classroom) {
      throw new AppError(404, 'NOT_FOUND', 'Classroom not found.');
    }
    if (classroom.teacherId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only export rosters for your own classes.');
    }

    const memberships = await ClassMembership.find({
      classroomId: classroom._id,
      status: 'active',
    }).populate('studentId', 'displayName gradeBand consentStatus status');

    const studentIds = memberships.map((m) => (m.studentId as unknown as { _id: string })._id);
    const completedSessions = await PracticeSession.find({
      studentId: { $in: studentIds },
      status: 'completed',
    }).select('studentId');

    const counts = new Map<string, number>();
    for (const s of completedSessions) {
      const id = s.studentId.toString();
      counts.set(id, (counts.get(id) || 0) + 1);
    }

    const lines = [
      'studentId,displayName,gradeBand,consentStatus,accountStatus,completedSessions',
      ...memberships.map((m) => {
        const stu = m.studentId as unknown as {
          _id: { toString(): string };
          displayName?: string;
          gradeBand?: string;
          consentStatus?: string;
          status?: string;
        };
        const id = stu._id.toString();
        const safeName = (stu.displayName || 'Student').replace(/"/g, '""');
        return `"${id}","${safeName}","${stu.gradeBand || ''}","${stu.consentStatus || ''}","${stu.status || ''}","${counts.get(id) || 0}"`;
      }),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="class-${classroom._id}-roster.csv"`);
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

const CreateAssignmentSchema = z.object({
  classroomId: z.string().min(8),
  activityId: z.string().min(8),
  dueAt: z.string().optional().nullable(),
  status: z.enum(['draft', 'scheduled', 'active']).default('active'),
  allowVoice: z.boolean().default(true),
  allowTyped: z.boolean().default(true),
});

teacherRouter.post('/assignments', validateBody(CreateAssignmentSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof CreateAssignmentSchema>;
    const classroom = await Classroom.findById(body.classroomId);
    if (!classroom || classroom.teacherId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only assign tasks to your own classrooms.');
    }

    const activity = await Activity.findById(body.activityId);
    if (!activity || activity.publishedStatus !== 'published') {
      throw new AppError(400, 'VALIDATION_ERROR', 'Only published activities can be assigned.');
    }

    const assignment = await Assignment.create({
      classroomId: classroom._id,
      schoolId: classroom.schoolId,
      activityId: activity._id,
      createdBy: req.auth!.userId,
      status: body.status,
      dueAt: body.dueAt ? new Date(body.dueAt) : null,
      settings: {
        allowVoice: body.allowVoice,
        allowTyped: body.allowTyped,
      },
    });

    res.status(201).json({ assignment });
  } catch (err) {
    next(err);
  }
});

const AssignmentStatusSchema = z.object({
  status: z.enum(['draft', 'scheduled', 'active', 'due', 'closed']),
});

teacherRouter.patch('/assignments/:id/status', validateBody(AssignmentStatusSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof AssignmentStatusSchema>;
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
    }
    const classroom = await Classroom.findById(assignment.classroomId);
    if (!classroom || classroom.teacherId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only manage assignments in your own classes.');
    }
    assignment.status = body.status;
    await assignment.save();
    res.json({ assignment });
  } catch (err) {
    next(err);
  }
});

const UpdateAssignmentSchema = z.object({
  status: z.enum(['draft', 'scheduled', 'active', 'due', 'closed']).optional(),
  dueAt: z.string().nullable().optional(),
  allowVoice: z.boolean().optional(),
  allowTyped: z.boolean().optional(),
});

teacherRouter.patch('/assignments/:id', validateBody(UpdateAssignmentSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof UpdateAssignmentSchema>;
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
    }
    const classroom = await Classroom.findById(assignment.classroomId);
    if (!classroom || classroom.teacherId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only manage assignments in your own classes.');
    }
    if (body.status) assignment.status = body.status;
    if (body.dueAt !== undefined) assignment.dueAt = body.dueAt ? new Date(body.dueAt) : null;
    if (body.allowVoice !== undefined) assignment.settings.allowVoice = body.allowVoice;
    if (body.allowTyped !== undefined) assignment.settings.allowTyped = body.allowTyped;
    await assignment.save();
    res.json({ assignment });
  } catch (err) {
    next(err);
  }
});

teacherRouter.delete('/assignments/:id', async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
    }
    const classroom = await Classroom.findById(assignment.classroomId);
    if (!classroom || classroom.teacherId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete assignments in your own classes.');
    }
    await Assignment.deleteOne({ _id: assignment._id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

teacherRouter.get('/reviews/:reportId', async (req, res, next) => {
  try {
    const report = await FeedbackReport.findById(req.params.reportId);
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Feedback report not found.');
    }
    const session = await PracticeSession.findById(report.sessionId)
      .populate('studentId', 'displayName gradeBand')
      .populate('activityId', 'title promptText type gradeBand');

    if (!session) {
      throw new AppError(404, 'NOT_FOUND', 'Session not found.');
    }

    const teacherClasses = await Classroom.find({ teacherId: req.auth!.userId }).select('_id');
    const studentObj = session.studentId as unknown as { _id: string };
    const membership = await ClassMembership.findOne({
      classroomId: { $in: teacherClasses.map((c) => c._id) },
      studentId: studentObj._id,
      status: 'active',
    });

    if (!membership) {
      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'rbac.access_denied',
        resourceType: 'teacher_review',
        resourceId: req.params.reportId,
      });
      throw new AppError(403, 'FORBIDDEN', 'Student is not enrolled in any of your classes.');
    }

    const submission = await Submission.findOne({ sessionId: session._id });
    res.json({ report, session, submission });
  } catch (err) {
    next(err);
  }
});

const ReviewPatchSchema = z.object({
  teacherNote: z.string().max(1000).optional(),
  override: z
    .object({
      dimension: z.string().min(2),
      indicator: z.enum(['Emerging', 'Developing', 'Proficient', 'Strong', 'Not Assessed']),
      reason: z.string().min(4).max(300),
    })
    .optional(),
});

teacherRouter.patch('/reviews/:reportId', validateBody(ReviewPatchSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof ReviewPatchSchema>;
    const report = await FeedbackReport.findById(req.params.reportId);
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Feedback report not found.');
    }

    const session = await PracticeSession.findById(report.sessionId);
    if (!session) {
      throw new AppError(404, 'NOT_FOUND', 'Session not found.');
    }

    const teacherClasses = await Classroom.find({ teacherId: req.auth!.userId }).select('_id');
    const membership = await ClassMembership.findOne({
      classroomId: { $in: teacherClasses.map((c) => c._id) },
      studentId: session.studentId,
      status: 'active',
    });

    if (!membership) {
      throw new AppError(403, 'FORBIDDEN', 'Cannot review a student outside your classes.');
    }

    if (typeof body.teacherNote === 'string') {
      report.teacherNote = body.teacherNote;
    }
    if (body.override) {
      report.teacherOverride = {
        ...body.override,
        teacherId: new mongoose.Types.ObjectId(req.auth!.userId),
        updatedAt: new Date(),
      };
      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'teacher.rubric_override',
        resourceType: 'feedback_report',
        resourceId: report._id.toString(),
        metadata: { dimension: body.override.dimension, indicator: body.override.indicator },
      });
    }

    await report.save();
    res.json({ report });
  } catch (err) {
    next(err);
  }
});

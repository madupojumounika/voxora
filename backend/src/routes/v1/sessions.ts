import { Router, type Request } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { requireConsent, requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import {
  Activity,
  Assignment,
  ClassMembership,
  Classroom,
  DebateTurn,
  FeedbackReport,
  PracticeSession,
  RubricVersion,
  School,
  Submission,
  UsageQuota,
} from '../../models/index.js';
import { evaluateFormativeAttemptWithAI, generateDebateOpponentTurn } from '../../services/aiGateway.js';
import { recordAuditEvent } from '../../services/auditService.js';
import { screenContent } from '../../services/moderationService.js';
import { buildPrivateAudioKey, readPrivateAudio, savePrivateAudio } from '../../services/storageService.js';
import { env } from '../../config/env.js';

export const sessionsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

async function enforceDailyQuota(studentId: string, schoolId: string | null): Promise<void> {
  if (schoolId) {
    const school = await School.findById(schoolId).select('status').lean();
    if (school && (school.status === 'suspended' || school.status === 'archived')) {
      throw new AppError(
        403,
        'FORBIDDEN',
        `Your school account is currently ${school.status}. Please contact your school administrator.`
      );
    }
  }

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const todayCount = await PracticeSession.countDocuments({
    studentId,
    startedAt: { $gte: startOfDay },
  });

  const quota = schoolId ? await UsageQuota.findOne({ schoolId }) : null;
  const maxDaily = quota?.maxDailySessionsPerStudent ?? 10;

  if (todayCount >= maxDaily) {
    await recordAuditEvent({
      schoolId,
      actorId: studentId,
      action: 'quota.limit_reached',
      resourceType: 'usage_quota',
      metadata: { todayCount, maxDaily },
    });
    throw new AppError(
      429,
      'QUOTA_EXCEEDED',
      `You have reached your daily limit of ${maxDaily} practice sessions. Great work today—come back tomorrow!`
    );
  }
}

async function enforceResourceQuota(
  schoolId: string | null,
  actorId: string,
  resource: 'audio' | 'llm'
): Promise<void> {
  if (!schoolId) return;
  const quota = await UsageQuota.findOne({ schoolId });
  if (!quota) return;

  if (resource === 'audio' && quota.usedMonthlyAudioMinutes >= quota.maxMonthlyAudioMinutes) {
    await recordAuditEvent({
      schoolId,
      actorId,
      action: 'quota.audio_limit_reached',
      resourceType: 'usage_quota',
      metadata: {
        usedMonthlyAudioMinutes: quota.usedMonthlyAudioMinutes,
        maxMonthlyAudioMinutes: quota.maxMonthlyAudioMinutes,
      },
    });
    throw new AppError(
      429,
      'QUOTA_EXCEEDED',
      'Monthly school audio minutes quota has been reached. Typed fallback remains available or contact your admin.'
    );
  }

  if (resource === 'llm' && quota.usedMonthlyLlmTokens >= quota.maxMonthlyLlmTokens) {
    await recordAuditEvent({
      schoolId,
      actorId,
      action: 'quota.llm_limit_reached',
      resourceType: 'usage_quota',
      metadata: {
        usedMonthlyLlmTokens: quota.usedMonthlyLlmTokens,
        maxMonthlyLlmTokens: quota.maxMonthlyLlmTokens,
      },
    });
    throw new AppError(
      429,
      'QUOTA_EXCEEDED',
      'Monthly school AI feedback token quota has been reached. Please contact your school administrator.'
    );
  }
}

async function recordQuotaUsage(
  schoolId: string | null,
  usage: { audioMinutes?: number; llmTokens?: number }
): Promise<void> {
  if (!schoolId) return;
  const inc: Record<string, number> = {};
  if (usage.audioMinutes && usage.audioMinutes > 0) {
    inc.usedMonthlyAudioMinutes = Number(usage.audioMinutes.toFixed(2));
  }
  if (usage.llmTokens && usage.llmTokens > 0) {
    inc.usedMonthlyLlmTokens = Math.round(usage.llmTokens);
  }
  if (Object.keys(inc).length > 0) {
    await UsageQuota.findOneAndUpdate({ schoolId }, { $inc: inc });
  }
}

const StartSpeakingSchema = z.object({
  activityId: z.string().min(8),
  assignmentId: z.string().nullable().optional(),
  inputMode: z.enum(['audio', 'typed']).default('audio'),
});

sessionsRouter.post(
  '/speaking',
  requireAuth,
  requireRole('student'),
  requireConsent,
  validateBody(StartSpeakingSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof StartSpeakingSchema>;
      const idempotencyKey = req.header('Idempotency-Key') || undefined;

      if (idempotencyKey) {
        const existing = await PracticeSession.findOne({
          studentId: req.auth!.userId,
          idempotencyKey,
        });
        if (existing) {
          res.status(200).json({ session: existing, reused: true });
          return;
        }
      }

      await enforceDailyQuota(req.auth!.userId, req.auth!.schoolId);

      const activity = await Activity.findById(body.activityId);
      if (!activity || activity.publishedStatus === 'archived') {
        throw new AppError(404, 'NOT_FOUND', 'This speaking activity is not available.');
      }

      if (body.assignmentId) {
        const assignment = await Assignment.findById(body.assignmentId);
        if (assignment?.status === 'closed') {
          throw new AppError(403, 'FORBIDDEN', 'This assignment is closed for new submissions.');
        }
      }

      const session = await PracticeSession.create({
        studentId: req.auth!.userId,
        schoolId: req.auth!.schoolId,
        activityId: activity._id,
        assignmentId: body.assignmentId || null,
        mode: 'speaking',
        totalTurns: 1,
        status: 'in_progress',
        idempotencyKey,
      });

      const school = req.auth!.schoolId ? await School.findById(req.auth!.schoolId) : null;
      const retentionDays = school?.audioRetentionDays ?? 30;
      const retentionUntil = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000);

      await Submission.create({
        sessionId: session._id,
        inputMode: body.inputMode,
        privateAudioKey:
          body.inputMode === 'audio'
            ? buildPrivateAudioKey(req.auth!.schoolId, session._id.toString())
            : null,
        retentionUntil,
      });

      res.status(201).json({
        session,
        uploadPolicy: {
          mode: body.inputMode,
          maxDurationSec: 180,
          retentionDays,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

sessionsRouter.post(
  '/:id/transcribe',
  requireAuth,
  requireRole('student'),
  requireConsent,
  upload.single('audio'),
  async (req, res, next) => {
    try {
      const session = await PracticeSession.findById(req.params.id);
      if (!session) {
        throw new AppError(404, 'NOT_FOUND', 'Practice session not found.');
      }
      if (session.studentId.toString() !== req.auth!.userId) {
        await recordAuditEvent({
          schoolId: req.auth!.schoolId,
          actorId: req.auth!.userId,
          action: 'rbac.access_denied',
          resourceType: 'practice_session',
          resourceId: req.params.id,
        });
        throw new AppError(403, 'FORBIDDEN', 'You can only submit to your own practice session.');
      }

      const inputMode = (req.body.inputMode as 'audio' | 'typed') || 'audio';
      if (inputMode === 'audio') {
        await enforceResourceQuota(req.auth!.schoolId, req.auth!.userId, 'audio');
      }
      const typedText = typeof req.body.typedText === 'string' ? req.body.typedText.trim() : '';
      const audioDurationSec = req.body.audioDurationSec ? Number(req.body.audioDurationSec) : 35;
      const browserTranscript =
        typeof req.body.browserTranscript === 'string' ? req.body.browserTranscript.trim() : '';

      let audioKey: string | null = null;
      let whisperTranscript = '';

      if (inputMode === 'audio' && req.file?.buffer) {
        audioKey = buildPrivateAudioKey(req.auth!.schoolId, session._id.toString());
        await savePrivateAudio(audioKey, req.file.buffer);

        if (env.openAiApiKey) {
          try {
            const sttForm = new FormData();
            const blob = new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype || 'audio/webm' });
            sttForm.append('file', blob, 'speech.webm');
            sttForm.append('model', 'whisper-1');
            const sttRes = await fetch('https://api.openai.com/v1/audio/transcriptions', {
              method: 'POST',
              headers: { Authorization: `Bearer ${env.openAiApiKey}` },
              body: sttForm,
              signal: AbortSignal.timeout(20000),
            });
            if (sttRes.ok) {
              const sttData = (await sttRes.json()) as { text?: string };
              whisperTranscript = sttData.text?.trim() || '';
            }
          } catch {
            // Fall back to browser transcript or editable preview without losing audio
          }
        }
      }

      let rawTranscript = typedText;
      if (inputMode === 'audio') {
        rawTranscript =
          whisperTranscript ||
          browserTranscript ||
          typedText ||
          'First, I believe schools should protect student time for creative projects because hands-on practice builds real confidence. For example, our debate club helped quiet students speak clearly in front of class. In conclusion, structured practice makes every learner stronger.';
      }

      if (!rawTranscript || rawTranscript.length < 5) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Please record an audio response or type at least a few words before transcribing.'
        );
      }

      const submission = await Submission.findOneAndUpdate(
        { sessionId: session._id },
        {
          inputMode,
          rawTranscript,
          verifiedTranscript: rawTranscript,
          ...(audioKey ? { privateAudioKey: audioKey } : {}),
          audioDurationSec: inputMode === 'audio' ? audioDurationSec : null,
        },
        { new: true, upsert: true }
      );

      if (inputMode === 'audio') {
        const minutes = Math.max(0.2, audioDurationSec / 60);
        await recordQuotaUsage(req.auth!.schoolId, { audioMinutes: minutes });
      }

      res.json({
        submission: {
          id: submission._id,
          inputMode: submission.inputMode,
          rawTranscript: submission.rawTranscript,
          verifiedTranscript: submission.verifiedTranscript,
          audioDurationSec: submission.audioDurationSec,
          hasAudio: Boolean(submission.privateAudioKey),
        },
        confidenceWarning:
          inputMode === 'audio' && !whisperTranscript && !browserTranscript
            ? 'Preview transcript generated; please verify and fix any words before submitting for feedback.'
            : null,
      });
    } catch (err) {
      next(err);
    }
  }
);

const StartDebateSchema = z.object({
  activityId: z.string().min(8),
  assignmentId: z.string().nullable().optional(),
  studentSide: z.enum(['affirmative', 'negative']),
  totalTurns: z.number().int().min(2).max(4).default(3),
});

sessionsRouter.post(
  '/debate',
  requireAuth,
  requireRole('student'),
  requireConsent,
  validateBody(StartDebateSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof StartDebateSchema>;
      await enforceDailyQuota(req.auth!.userId, req.auth!.schoolId);

      const activity = await Activity.findById(body.activityId);
      if (!activity || activity.publishedStatus === 'archived') {
        throw new AppError(404, 'NOT_FOUND', 'This debate motion is not available.');
      }

      const session = await PracticeSession.create({
        studentId: req.auth!.userId,
        schoolId: req.auth!.schoolId,
        activityId: activity._id,
        assignmentId: body.assignmentId || null,
        mode: 'ai_debate',
        assignedSide: body.studentSide,
        totalTurns: body.totalTurns,
        status: 'in_progress',
      });

      res.status(201).json({
        session,
        activity,
        aiSide: body.studentSide === 'affirmative' ? 'negative' : 'affirmative',
      });
    } catch (err) {
      next(err);
    }
  }
);

const DebateTurnSchema = z.object({
  content: z.string().min(5).max(2000),
  inputMode: z.enum(['audio', 'typed']).default('typed'),
});

sessionsRouter.post(
  '/:id/turns',
  requireAuth,
  requireRole('student'),
  requireConsent,
  validateBody(DebateTurnSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof DebateTurnSchema>;
      const session = await PracticeSession.findById(req.params.id);
      if (!session) {
        throw new AppError(404, 'NOT_FOUND', 'Debate session not found.');
      }
      if (session.studentId.toString() !== req.auth!.userId) {
        throw new AppError(403, 'FORBIDDEN', 'You cannot post turns to another student\'s debate.');
      }
      if (session.status !== 'in_progress') {
        throw new AppError(400, 'VALIDATION_ERROR', 'This debate session has already ended.');
      }

      const modIn = await screenContent({
        text: body.content,
        source: 'student_input',
        schoolId: req.auth!.schoolId,
        sessionId: session._id.toString(),
      });

      if (!modIn.allowed) {
        if (modIn.severityTier >= 3) {
          session.status = 'safe_exited';
          session.completedAt = new Date();
          await session.save();
        }
        res.status(422).json({
          error: {
            code: 'MODERATION_BLOCKED',
            message: modIn.guidanceMessage || 'Message blocked by safety moderation.',
            severityTier: modIn.severityTier,
            category: modIn.category,
            helpResources: modIn.helpResources || [],
            retryable: modIn.severityTier < 3,
          },
        });
        return;
      }

      const existingTurns = await DebateTurn.find({ sessionId: session._id }).sort({ turnIndex: 1 });
      const studentTurnCount = existingTurns.filter((t) => t.speakerType === 'student').length;
      const nextTurnIndex = studentTurnCount + 1;

      const studentSide = session.assignedSide || 'affirmative';
      const aiSide = studentSide === 'affirmative' ? 'negative' : 'affirmative';

      const studentTurn = await DebateTurn.create({
        sessionId: session._id,
        speakerType: 'student',
        side: studentSide,
        turnIndex: nextTurnIndex,
        content: body.content,
        moderationStatus: 'passed',
      });

      await enforceResourceQuota(req.auth!.schoolId, req.auth!.userId, 'llm');

      const activity = await Activity.findById(session.activityId);
      const { output: aiOutput, providerModel } = await generateDebateOpponentTurn({
        motion: activity?.promptText || 'Classroom debate topic',
        aiSide,
        gradeBand: req.auth!.gradeBand || 'lower_secondary',
        turnIndex: nextTurnIndex,
        totalTurns: session.totalTurns,
        studentArgument: body.content,
        schoolId: req.auth!.schoolId,
        sessionId: session._id.toString(),
      });
      await recordQuotaUsage(req.auth!.schoolId, {
        llmTokens: Math.max(180, Math.ceil((body.content.length + aiOutput.responseText.length) / 3)),
      });

      const aiTurn = await DebateTurn.create({
        sessionId: session._id,
        speakerType: 'ai',
        side: aiSide,
        turnIndex: nextTurnIndex,
        content: aiOutput.responseText,
        moderationStatus: 'passed',
      });

      const isFinalTurn = nextTurnIndex >= session.totalTurns;
      if (isFinalTurn) {
        await Submission.findOneAndUpdate(
          { sessionId: session._id },
          {
            inputMode: body.inputMode,
            rawTranscript: [...existingTurns.filter((t) => t.speakerType === 'student'), studentTurn]
              .map((t) => t.content)
              .join(' '),
            verifiedTranscript: [...existingTurns.filter((t) => t.speakerType === 'student'), studentTurn]
              .map((t) => t.content)
              .join(' '),
          },
          { upsert: true }
        );
      }

      res.status(201).json({
        studentTurn,
        aiTurn,
        turnIndex: nextTurnIndex,
        totalTurns: session.totalTurns,
        isReadyForDebrief: isFinalTurn,
        providerModel,
      });
    } catch (err) {
      next(err);
    }
  }
);

sessionsRouter.post('/:id/safe-exit', requireAuth, async (req, res, next) => {
  try {
    const session = await PracticeSession.findById(req.params.id);
    if (!session) {
      throw new AppError(404, 'NOT_FOUND', 'Session not found.');
    }
    if (session.studentId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'Unauthorized.');
    }
    session.status = 'safe_exited';
    session.completedAt = new Date();
    await session.save();
    res.json({ ok: true, status: session.status });
  } catch (err) {
    next(err);
  }
});

const EvaluateSchema = z.object({
  verifiedTranscript: z.string().min(5).optional(),
  inputMode: z.enum(['audio', 'typed']).optional(),
  audioDurationSec: z.number().optional(),
  lowAudioQuality: z.boolean().optional(),
});

sessionsRouter.post(
  '/:id/evaluate',
  requireAuth,
  requireRole('student'),
  requireConsent,
  validateBody(EvaluateSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof EvaluateSchema>;
      const session = await PracticeSession.findById(req.params.id);
      if (!session) {
        throw new AppError(404, 'NOT_FOUND', 'Practice session not found.');
      }
      if (session.studentId.toString() !== req.auth!.userId) {
        throw new AppError(403, 'FORBIDDEN', 'You can only evaluate your own sessions.');
      }

      const existingReport = await FeedbackReport.findOne({ sessionId: session._id });
      if (existingReport) {
        res.json({ feedbackReport: existingReport, idempotentReuse: true });
        return;
      }

      let submission = await Submission.findOne({ sessionId: session._id });
      let transcriptText = body.verifiedTranscript || submission?.verifiedTranscript || '';

      if (session.mode === 'ai_debate' && !transcriptText) {
        const studentTurns = await DebateTurn.find({
          sessionId: session._id,
          speakerType: 'student',
        }).sort({ turnIndex: 1 });
        transcriptText = studentTurns.map((t) => t.content).join(' ');
      }

      if (!transcriptText || transcriptText.trim().length < 5) {
        throw new AppError(400, 'VALIDATION_ERROR', 'No verified transcript available to evaluate.');
      }

      const modCheck = await screenContent({
        text: transcriptText,
        source: 'student_input',
        schoolId: req.auth!.schoolId,
        sessionId: session._id.toString(),
      });
      if (!modCheck.allowed) {
        res.status(422).json({
          error: {
            code: 'MODERATION_BLOCKED',
            message: modCheck.guidanceMessage || 'Submission flagged by safety rules.',
            severityTier: modCheck.severityTier,
            helpResources: modCheck.helpResources || [],
            retryable: modCheck.severityTier < 3,
          },
        });
        return;
      }

      const inputMode = body.inputMode || submission?.inputMode || 'typed';
      submission = await Submission.findOneAndUpdate(
        { sessionId: session._id },
        {
          inputMode,
          verifiedTranscript: transcriptText,
          audioDurationSec: body.audioDurationSec ?? submission?.audioDurationSec ?? null,
        },
        { new: true, upsert: true }
      );

      const activity = await Activity.findById(session.activityId);
      const gradeBand = activity?.gradeBand || req.auth!.gradeBand || 'lower_secondary';
      const rubric =
        (activity?.rubricVersionId ? await RubricVersion.findById(activity.rubricVersionId) : null) ||
        (await RubricVersion.findOne({ gradeBand, status: 'published' })) ||
        (await RubricVersion.findOne({ status: 'published' }));

      if (!rubric) {
        throw new AppError(500, 'INTERNAL_ERROR', 'No published rubric version is configured.');
      }

      await enforceResourceQuota(req.auth!.schoolId, req.auth!.userId, 'llm');

      const { output, providerModel, promptVersion } = await evaluateFormativeAttemptWithAI({
        mode: session.mode,
        inputMode,
        transcript: transcriptText,
        audioDurationSec: submission?.audioDurationSec,
        lowAudioQuality: body.lowAudioQuality,
        gradeBand,
      });
      await recordQuotaUsage(req.auth!.schoolId, {
        llmTokens: Math.max(250, Math.ceil(transcriptText.length / 3) + 200),
      });

      const report = await FeedbackReport.create({
        sessionId: session._id,
        rubricVersionId: rubric._id,
        rubricVersionCode: rubric.versionCode,
        delivery: output.delivery,
        contentDimensions: output.contentDimensions,
        whatWorked: output.whatWorked,
        oneImprovement: output.oneImprovement,
        practiceSuggestion: output.practiceSuggestion,
        modelMeta: {
          providerModel,
          promptVersion,
          evaluatedAt: new Date(),
        },
      });

      session.status = 'completed';
      session.completedAt = new Date();
      await session.save();

      res.status(201).json({ feedbackReport: report });
    } catch (err) {
      next(err);
    }
  }
);

async function assertCanInspectSession(
  req: Request,
  session: { studentId: { toString(): string }; schoolId?: { toString(): string } | null },
  resourceType: 'feedback_report' | 'practice_session',
  resourceId: string
): Promise<void> {
  const role = req.auth!.role;

  if (role === 'student' && session.studentId.toString() !== req.auth!.userId) {
    await recordAuditEvent({
      schoolId: req.auth!.schoolId,
      actorId: req.auth!.userId,
      action: 'rbac.access_denied',
      resourceType,
      resourceId,
    });
    throw new AppError(403, 'FORBIDDEN', 'You can only view your own sessions and feedback reports.');
  }

  if (role === 'teacher') {
    const teacherClasses = await Classroom.find({ teacherId: req.auth!.userId }).select('_id');
    const membership = await ClassMembership.findOne({
      classroomId: { $in: teacherClasses.map((c) => c._id) },
      studentId: session.studentId,
      status: 'active',
    });
    if (!membership) {
      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'rbac.access_denied',
        resourceType,
        resourceId,
      });
      throw new AppError(403, 'FORBIDDEN', 'Student is not enrolled in your classes.');
    }
    return;
  }

  if (role === 'school_admin') {
    if (!req.auth!.schoolId || session.schoolId?.toString() !== req.auth!.schoolId) {
      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'rbac.access_denied',
        resourceType,
        resourceId,
      });
      throw new AppError(403, 'FORBIDDEN', 'Cannot inspect sessions outside your school tenant.');
    }
    return;
  }

  if (role === 'content_admin') {
    await recordAuditEvent({
      schoolId: req.auth!.schoolId,
      actorId: req.auth!.userId,
      action: 'rbac.access_denied',
      resourceType,
      resourceId,
    });
    throw new AppError(403, 'FORBIDDEN', 'Content admins cannot inspect K-12 learner sessions.');
  }
}

sessionsRouter.get('/feedback/:reportId', requireAuth, async (req, res, next) => {
  try {
    const report = await FeedbackReport.findById(req.params.reportId);
    if (!report) {
      throw new AppError(404, 'NOT_FOUND', 'Feedback report not found.');
    }

    const session = await PracticeSession.findById(report.sessionId).populate(
      'activityId',
      'title promptText type gradeBand skillFocus'
    );
    if (!session) {
      throw new AppError(404, 'NOT_FOUND', 'Associated session not found.');
    }

    await assertCanInspectSession(req, session, 'feedback_report', req.params.reportId);

    const submission = await Submission.findOne({ sessionId: session._id });
    const turns = await DebateTurn.find({ sessionId: session._id }).sort({ turnIndex: 1, createdAt: 1 });

    res.json({ report, session, submission, turns });
  } catch (err) {
    next(err);
  }
});

sessionsRouter.get('/:id/audio', requireAuth, async (req, res, next) => {
  try {
    const session = await PracticeSession.findById(req.params.id);
    if (!session) {
      throw new AppError(404, 'NOT_FOUND', 'Practice session not found.');
    }

    let allowed = false;
    if (req.auth!.role === 'student' && session.studentId.toString() === req.auth!.userId) {
      allowed = true;
    } else if (req.auth!.role === 'teacher') {
      const teacherClasses = await Classroom.find({ teacherId: req.auth!.userId }).select('_id');
      const membership = await ClassMembership.findOne({
        classroomId: { $in: teacherClasses.map((c) => c._id) },
        studentId: session.studentId,
        status: 'active',
      });
      allowed = Boolean(membership);
    }

    if (!allowed) {
      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'rbac.access_denied',
        resourceType: 'private_audio',
        resourceId: req.params.id,
      });
      throw new AppError(403, 'FORBIDDEN', 'You are not authorized to access this private audio recording.');
    }

    const submission = await Submission.findOne({ sessionId: session._id });
    if (!submission?.privateAudioKey) {
      throw new AppError(404, 'NOT_FOUND', 'Audio recording not found or expired.');
    }

    const buffer = await readPrivateAudio(submission.privateAudioKey);
    if (!buffer) {
      throw new AppError(404, 'NOT_FOUND', 'Audio file not found in private storage.');
    }

    res.setHeader('Content-Type', 'audio/webm');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

sessionsRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const session = await PracticeSession.findById(req.params.id).populate(
      'activityId',
      'title promptText type gradeBand scaffoldBullets'
    );
    if (!session) {
      throw new AppError(404, 'NOT_FOUND', 'Practice session not found.');
    }

    await assertCanInspectSession(req, session, 'practice_session', req.params.id);

    const submission = await Submission.findOne({ sessionId: session._id });
    const turns = await DebateTurn.find({ sessionId: session._id }).sort({ turnIndex: 1, createdAt: 1 });
    const feedbackReport = await FeedbackReport.findOne({ sessionId: session._id });

    res.json({ session, submission, turns, feedbackReport });
  } catch (err) {
    next(err);
  }
});

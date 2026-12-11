import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { DeletionRequest, ModerationEvent } from '../../models/index.js';
import { recordAuditEvent } from '../../services/auditService.js';

export const safetyRouter = Router();

const FlagSchema = z.object({
  sessionId: z.string().optional(),
  category: z.string().min(2).max(80).default('unhelpful_or_confusing_ai'),
  summary: z.string().min(4).max(400),
});

safetyRouter.post('/safety/report', requireAuth, validateBody(FlagSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof FlagSchema>;
    const ticket = await ModerationEvent.create({
      schoolId: req.auth!.schoolId,
      sessionId: body.sessionId || null,
      severityTier: 2,
      source: 'user_flag',
      category: body.category,
      redactedSummary: body.summary.slice(0, 200),
      status: 'open',
    });

    res.status(201).json({
      ticketId: ticket._id,
      message: 'Thank you for letting us know. Our safety team will review this without affecting your progress.',
    });
  } catch (err) {
    next(err);
  }
});

const DeletionSchema = z.object({
  targetUserId: z.string().optional(),
  reason: z.string().min(4).max(300).default('Privacy deletion request'),
});

safetyRouter.post(
  '/privacy/deletion-requests',
  requireAuth,
  validateBody(DeletionSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof DeletionSchema>;
      const targetUserId =
        req.auth!.role === 'student' ? req.auth!.userId : body.targetUserId || req.auth!.userId;

      const request = await DeletionRequest.create({
        targetUserId,
        requestedBy: req.auth!.userId,
        schoolId: req.auth!.schoolId,
        reason: body.reason,
        status: 'queued',
      });

      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'privacy.deletion_requested',
        resourceType: 'deletion_request',
        resourceId: request._id.toString(),
        metadata: { targetUserId },
      });

      res.status(201).json({ deletionRequest: request });
    } catch (err) {
      next(err);
    }
  }
);

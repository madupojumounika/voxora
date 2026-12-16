import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import { ArgumentDraft } from '../../models/index.js';
import { coachArgumentDraft } from '../../services/aiGateway.js';

export const argumentsRouter = Router();

const DraftSchema = z.object({
  activityId: z.string().nullable().optional(),
  title: z.string().min(1).max(160).default('Untitled Argument Draft'),
  claim: z.string().max(2000).default(''),
  reason: z.string().max(2000).default(''),
  evidence: z.string().max(2000).default(''),
  counterargument: z.string().max(2000).default(''),
  rebuttal: z.string().max(2000).default(''),
});

argumentsRouter.get('/', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const drafts = await ArgumentDraft.find({ studentId: req.auth!.userId })
      .populate('activityId', 'title promptText gradeBand')
      .sort({ updatedAt: -1 });
    res.json({ drafts });
  } catch (err) {
    next(err);
  }
});

argumentsRouter.post(
  '/',
  requireAuth,
  requireRole('student'),
  validateBody(DraftSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof DraftSchema>;
      const draft = await ArgumentDraft.create({
        studentId: req.auth!.userId,
        activityId: body.activityId || null,
        title: body.title,
        claim: body.claim,
        reason: body.reason,
        evidence: body.evidence,
        counterargument: body.counterargument,
        rebuttal: body.rebuttal,
      });
      res.status(201).json({ draft });
    } catch (err) {
      next(err);
    }
  }
);

argumentsRouter.put(
  '/:id',
  requireAuth,
  requireRole('student'),
  validateBody(DraftSchema.partial()),
  async (req, res, next) => {
    try {
      const draft = await ArgumentDraft.findById(req.params.id);
      if (!draft) {
        throw new AppError(404, 'NOT_FOUND', 'Argument draft not found.');
      }
      if (draft.studentId.toString() !== req.auth!.userId) {
        throw new AppError(403, 'FORBIDDEN', 'You can only edit your own argument drafts.');
      }

      Object.assign(draft, req.body);
      await draft.save();
      res.json({ draft });
    } catch (err) {
      next(err);
    }
  }
);

argumentsRouter.delete('/:id', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const draft = await ArgumentDraft.findById(req.params.id);
    if (!draft) {
      throw new AppError(404, 'NOT_FOUND', 'Argument draft not found.');
    }
    if (draft.studentId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete your own argument drafts.');
    }
    await ArgumentDraft.deleteOne({ _id: draft._id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

argumentsRouter.post('/:id/coach', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const draft = await ArgumentDraft.findById(req.params.id);
    if (!draft) {
      throw new AppError(404, 'NOT_FOUND', 'Argument draft not found.');
    }
    if (draft.studentId.toString() !== req.auth!.userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only request coaching on your own drafts.');
    }
    const coaching = await coachArgumentDraft({
      title: draft.title,
      claim: draft.claim,
      reason: draft.reason,
      evidence: draft.evidence,
      counterargument: draft.counterargument,
      rebuttal: draft.rebuttal,
    });
    res.json({ coaching });
  } catch (err) {
    next(err);
  }
});

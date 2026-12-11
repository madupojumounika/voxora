import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import { GuardianConsent, User } from '../../models/index.js';
import { recordAuditEvent } from '../../services/auditService.js';

export const onboardingRouter = Router();

const OnboardingSchema = z.object({
  gradeBand: z.enum(['upper_primary', 'lower_secondary', 'upper_secondary']),
  locale: z.string().min(2).max(15).default('en-US'),
  language: z.string().min(2).max(10).default('en'),
  learningGoal: z.string().min(3).max(160),
  aiNoticeAcknowledged: z.boolean().refine((v) => v === true, {
    message: 'Please acknowledge the age-appropriate AI & privacy notice.',
  }),
  guardianRef: z.string().min(2).max(100).default('School-Verified Guardian Consent'),
});

onboardingRouter.post(
  '/',
  requireAuth,
  requireRole('student', 'teacher'),
  validateBody(OnboardingSchema),
  async (req, res, next) => {
    try {
      const data = req.body as z.infer<typeof OnboardingSchema>;

      const updatedUser = await User.findByIdAndUpdate(
        req.auth!.userId,
        {
          gradeBand: data.gradeBand,
          locale: data.locale,
          language: data.language,
          learningGoal: data.learningGoal,
          onboardingCompleted: true,
          consentStatus: 'granted',
        },
        { new: true }
      ).select('-passwordHash');

      await GuardianConsent.create({
        studentId: req.auth!.userId,
        guardianRef: data.guardianRef,
        consentScope: 'voice_and_ai_practice',
        policyVersion: 'v1.0-2026',
        status: 'granted',
      });

      await recordAuditEvent({
        schoolId: req.auth!.schoolId,
        actorId: req.auth!.userId,
        action: 'consent.recorded',
        resourceType: 'guardian_consent',
        resourceId: req.auth!.userId,
        metadata: {
          policyVersion: 'v1.0-2026',
          gradeBand: data.gradeBand,
        },
      });

      res.json({
        user: {
          id: updatedUser?._id,
          gradeBand: updatedUser?.gradeBand,
          locale: updatedUser?.locale,
          language: updatedUser?.language,
          learningGoal: updatedUser?.learningGoal,
          onboardingCompleted: updatedUser?.onboardingCompleted,
          consentStatus: updatedUser?.consentStatus,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

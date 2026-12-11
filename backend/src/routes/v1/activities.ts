import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import {
  Activity,
  ArgumentDraft,
  Assignment,
  ClassMembership,
  FeedbackReport,
  PracticeSession,
} from '../../models/index.js';

export const activitiesRouter = Router();

activitiesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const { type, gradeBand } = req.query as { type?: string; gradeBand?: string };
    const filter: Record<string, unknown> = {
      publishedStatus: 'published',
    };

    if (type && ['speaking', 'argument_lab', 'ai_debate'].includes(type)) {
      filter.type = type;
    }

    if (req.auth!.role === 'student') {
      filter.gradeBand = req.auth!.gradeBand || 'lower_secondary';
      if (req.auth!.schoolId) {
        filter.hiddenBySchoolIds = { $ne: req.auth!.schoolId };
      }
    } else if (gradeBand && ['upper_primary', 'lower_secondary', 'upper_secondary'].includes(gradeBand)) {
      filter.gradeBand = gradeBand;
    }

    const activities = await Activity.find(filter).sort({ createdAt: -1 });

    let assignments: unknown[] = [];
    if (req.auth!.role === 'student') {
      const memberships = await ClassMembership.find({
        studentId: req.auth!.userId,
        status: 'active',
      });
      const classIds = memberships.map((m) => m.classroomId);
      if (classIds.length > 0) {
        assignments = await Assignment.find({
          classroomId: { $in: classIds },
          status: { $in: ['active', 'due'] },
        })
          .populate('activityId')
          .populate('classroomId', 'name gradeBand')
          .sort({ dueAt: 1 });
      }
    }

    res.json({ activities, assignments });
  } catch (err) {
    next(err);
  }
});

activitiesRouter.get('/progress', requireAuth, async (req, res, next) => {
  try {
    const sessions = await PracticeSession.find({ studentId: req.auth!.userId })
      .populate('activityId', 'title type gradeBand skillFocus')
      .sort({ startedAt: -1 })
      .limit(50);

    const sessionIds = sessions.map((s) => s._id);
    const reports = await FeedbackReport.find({ sessionId: { $in: sessionIds } });
    const reportMap = new Map(reports.map((r) => [r.sessionId.toString(), r]));

    const drafts = await ArgumentDraft.find({ studentId: req.auth!.userId })
      .populate('activityId', 'title')
      .sort({ updatedAt: -1 });

    // Build per-dimension formative trend summary (never a composite score)
    const dimensionTrends: Record<string, { latest: string; count: number }> = {};
    for (const r of reports) {
      if (r.delivery.status === 'assessed') {
        dimensionTrends['Delivery (Audio)'] = dimensionTrends['Delivery (Audio)'] || {
          latest: r.delivery.indicator,
          count: 0,
        };
        dimensionTrends['Delivery (Audio)'].count += 1;
      }
      for (const d of r.contentDimensions) {
        if (!dimensionTrends[d.dimension]) {
          dimensionTrends[d.dimension] = { latest: d.indicator, count: 1 };
        } else {
          dimensionTrends[d.dimension].count += 1;
        }
      }
    }

    const latestReport = reports[0] || null;

    res.json({
      sessions: sessions.map((s) => ({
        ...s.toObject(),
        feedbackReport: reportMap.get(s._id.toString()) || null,
      })),
      drafts,
      dimensionTrends,
      recommendedNextPractice:
        latestReport?.practiceSuggestion ||
        'Start with a 60-second Speaking Arena prompt or map out a Claim-Reason-Evidence card in Argument Lab.',
    });
  } catch (err) {
    next(err);
  }
});

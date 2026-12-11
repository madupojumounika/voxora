import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { ActivityType } from './curriculum.js';

export type ProficiencyIndicator = 'Emerging' | 'Developing' | 'Proficient' | 'Strong' | 'Not Assessed';

export interface IPracticeSession extends Document {
  studentId: Types.ObjectId;
  schoolId: Types.ObjectId | null;
  activityId: Types.ObjectId;
  assignmentId?: Types.ObjectId | null;
  mode: ActivityType;
  assignedSide?: 'affirmative' | 'negative' | null;
  totalTurns: number;
  status: 'in_progress' | 'completed' | 'safe_exited';
  idempotencyKey?: string;
  startedAt: Date;
  completedAt?: Date | null;
}

const PracticeSessionSchema = new Schema<IPracticeSession>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', default: null, index: true },
    activityId: { type: Schema.Types.ObjectId, ref: 'Activity', required: true },
    assignmentId: { type: Schema.Types.ObjectId, ref: 'Assignment', default: null },
    mode: { type: String, enum: ['speaking', 'argument_lab', 'ai_debate'], required: true },
    assignedSide: { type: String, enum: ['affirmative', 'negative'], default: null },
    totalTurns: { type: Number, default: 3 },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'safe_exited'],
      default: 'in_progress',
    },
    idempotencyKey: { type: String, index: true, sparse: true },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export interface ISubmission extends Document {
  sessionId: Types.ObjectId;
  inputMode: 'audio' | 'typed';
  rawTranscript?: string;
  verifiedTranscript?: string;
  privateAudioKey?: string | null;
  audioDurationSec?: number | null;
  retentionUntil?: Date | null;
}

const SubmissionSchema = new Schema<ISubmission>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'PracticeSession', required: true, index: true },
    inputMode: { type: String, enum: ['audio', 'typed'], required: true },
    rawTranscript: { type: String, default: '' },
    verifiedTranscript: { type: String, default: '' },
    privateAudioKey: { type: String, default: null },
    audioDurationSec: { type: Number, default: null },
    retentionUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

export interface IDebateTurn extends Document {
  sessionId: Types.ObjectId;
  speakerType: 'student' | 'ai';
  side: 'affirmative' | 'negative';
  turnIndex: number;
  content: string;
  moderationStatus: 'passed' | 'redirected' | 'blocked';
}

const DebateTurnSchema = new Schema<IDebateTurn>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'PracticeSession', required: true, index: true },
    speakerType: { type: String, enum: ['student', 'ai'], required: true },
    side: { type: String, enum: ['affirmative', 'negative'], required: true },
    turnIndex: { type: Number, required: true },
    content: { type: String, required: true },
    moderationStatus: { type: String, enum: ['passed', 'redirected', 'blocked'], default: 'passed' },
  },
  { timestamps: true }
);

export interface IArgumentDraft extends Document {
  studentId: Types.ObjectId;
  activityId?: Types.ObjectId | null;
  title: string;
  claim: string;
  reason: string;
  evidence: string;
  counterargument: string;
  rebuttal: string;
}

const ArgumentDraftSchema = new Schema<IArgumentDraft>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    activityId: { type: Schema.Types.ObjectId, ref: 'Activity', default: null },
    title: { type: String, default: 'Untitled Argument Draft' },
    claim: { type: String, default: '' },
    reason: { type: String, default: '' },
    evidence: { type: String, default: '' },
    counterargument: { type: String, default: '' },
    rebuttal: { type: String, default: '' },
  },
  { timestamps: true }
);

export interface IFeedbackReport extends Document {
  sessionId: Types.ObjectId;
  rubricVersionId: Types.ObjectId;
  rubricVersionCode: string;
  delivery: {
    status: 'assessed' | 'not_assessed';
    reasonIfNotAssessed: 'typed_input' | 'low_audio_quality' | null;
    paceWpm: number | null;
    fillerCount: number | null;
    indicator: ProficiencyIndicator;
    observation: string;
  };
  contentDimensions: Array<{
    dimension: string;
    status: 'assessed' | 'not_assessed';
    indicator: ProficiencyIndicator;
    evidenceExcerpt: string;
    explanation: string;
  }>;
  whatWorked: string[];
  oneImprovement: string;
  practiceSuggestion: string;
  modelMeta: {
    providerModel: string;
    promptVersion: string;
    evaluatedAt: Date;
  };
  teacherNote?: string;
  teacherOverride?: {
    dimension: string;
    indicator: ProficiencyIndicator;
    reason: string;
    teacherId: Types.ObjectId;
    updatedAt: Date;
  } | null;
}

const FeedbackReportSchema = new Schema<IFeedbackReport>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'PracticeSession', required: true, unique: true },
    rubricVersionId: { type: Schema.Types.ObjectId, ref: 'RubricVersion', required: true },
    rubricVersionCode: { type: String, required: true },
    delivery: {
      status: { type: String, enum: ['assessed', 'not_assessed'], required: true },
      reasonIfNotAssessed: { type: String, enum: ['typed_input', 'low_audio_quality', null], default: null },
      paceWpm: { type: Number, default: null },
      fillerCount: { type: Number, default: null },
      indicator: {
        type: String,
        enum: ['Emerging', 'Developing', 'Proficient', 'Strong', 'Not Assessed'],
        required: true,
      },
      observation: { type: String, required: true },
    },
    contentDimensions: [
      {
        dimension: { type: String, required: true },
        status: { type: String, enum: ['assessed', 'not_assessed'], required: true },
        indicator: {
          type: String,
          enum: ['Emerging', 'Developing', 'Proficient', 'Strong', 'Not Assessed'],
          required: true,
        },
        evidenceExcerpt: { type: String, required: true },
        explanation: { type: String, required: true },
      },
    ],
    whatWorked: { type: [String], required: true },
    oneImprovement: { type: String, required: true },
    practiceSuggestion: { type: String, required: true },
    modelMeta: {
      providerModel: { type: String, required: true },
      promptVersion: { type: String, required: true },
      evaluatedAt: { type: Date, default: Date.now },
    },
    teacherNote: { type: String, default: '' },
    teacherOverride: {
      type: Schema.Types.Mixed,
      default: null,
    },
  },
  { timestamps: true }
);

export const PracticeSession = mongoose.model<IPracticeSession>('PracticeSession', PracticeSessionSchema);
export const Submission = mongoose.model<ISubmission>('Submission', SubmissionSchema);
export const DebateTurn = mongoose.model<IDebateTurn>('DebateTurn', DebateTurnSchema);
export const ArgumentDraft = mongoose.model<IArgumentDraft>('ArgumentDraft', ArgumentDraftSchema);
export const FeedbackReport = mongoose.model<IFeedbackReport>('FeedbackReport', FeedbackReportSchema);

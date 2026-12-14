import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IModerationEvent extends Document {
  schoolId: Types.ObjectId | null;
  sessionId?: Types.ObjectId | null;
  severityTier: 1 | 2 | 3 | 4;
  source: 'student_input' | 'ai_output' | 'user_flag';
  category: string;
  redactedSummary: string;
  status: 'open' | 'escalated' | 'resolved' | 'dismissed';
  resolvedBy?: Types.ObjectId | null;
  resolutionNote?: string;
}

const ModerationEventSchema = new Schema<IModerationEvent>(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', default: null, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'PracticeSession', default: null },
    severityTier: { type: Number, enum: [1, 2, 3, 4], required: true, index: true },
    source: { type: String, enum: ['student_input', 'ai_output', 'user_flag'], required: true },
    category: { type: String, required: true },
    redactedSummary: { type: String, required: true },
    status: { type: String, enum: ['open', 'escalated', 'resolved', 'dismissed'], default: 'open' },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    resolutionNote: { type: String, default: '' },
  },
  { timestamps: true }
);

export interface IUsageQuota extends Document {
  schoolId: Types.ObjectId;
  maxDailySessionsPerStudent: number;
  maxDailyAudioMinutesPerStudent: number;
  maxDailyLlmTokensPerStudent: number;
  maxMonthlyAudioMinutes: number;
  maxMonthlyLlmTokens: number;
  usedMonthlyAudioMinutes: number;
  usedMonthlyLlmTokens: number;
}

const UsageQuotaSchema = new Schema<IUsageQuota>(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', required: true, unique: true },
    maxDailySessionsPerStudent: { type: Number, default: 10 },
    maxDailyAudioMinutesPerStudent: { type: Number, default: 30 },
    maxDailyLlmTokensPerStudent: { type: Number, default: 50000 },
    maxMonthlyAudioMinutes: { type: Number, default: 3000 },
    maxMonthlyLlmTokens: { type: Number, default: 10000000 },
    usedMonthlyAudioMinutes: { type: Number, default: 0 },
    usedMonthlyLlmTokens: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export interface IAuditEvent extends Document {
  schoolId: Types.ObjectId | null;
  actorId: Types.ObjectId | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const AuditEventSchema = new Schema<IAuditEvent>(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', default: null, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export interface IDeletionRequest extends Document {
  targetUserId: Types.ObjectId;
  requestedBy: Types.ObjectId;
  schoolId: Types.ObjectId | null;
  reason: string;
  status: 'queued' | 'completed';
  completedAt?: Date | null;
}

const DeletionRequestSchema = new Schema<IDeletionRequest>(
  {
    targetUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', default: null },
    reason: { type: String, default: 'Guardian/Student privacy deletion request' },
    status: { type: String, enum: ['queued', 'completed'], default: 'queued' },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const ModerationEvent = mongoose.model<IModerationEvent>('ModerationEvent', ModerationEventSchema);
export const UsageQuota = mongoose.model<IUsageQuota>('UsageQuota', UsageQuotaSchema);
export const AuditEvent = mongoose.model<IAuditEvent>('AuditEvent', AuditEventSchema);
export const DeletionRequest = mongoose.model<IDeletionRequest>('DeletionRequest', DeletionRequestSchema);

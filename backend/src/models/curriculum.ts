import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { GradeBand } from './identity.js';

export type ActivityType = 'speaking' | 'argument_lab' | 'ai_debate';

export interface IActivity extends Document {
  type: ActivityType;
  title: string;
  promptText: string;
  scaffoldBullets: string[];
  gradeBand: GradeBand;
  difficulty: 'starter' | 'standard' | 'challenge';
  skillFocus: string;
  safetyCategory: string;
  rubricVersionId: Types.ObjectId;
  publishedStatus: 'draft' | 'published' | 'archived';
  hiddenBySchoolIds: Types.ObjectId[];
}

const ActivitySchema = new Schema<IActivity>(
  {
    type: { type: String, enum: ['speaking', 'argument_lab', 'ai_debate'], required: true, index: true },
    title: { type: String, required: true, trim: true },
    promptText: { type: String, required: true },
    scaffoldBullets: { type: [String], default: [] },
    gradeBand: {
      type: String,
      enum: ['upper_primary', 'lower_secondary', 'upper_secondary'],
      required: true,
      index: true,
    },
    difficulty: { type: String, enum: ['starter', 'standard', 'challenge'], default: 'standard' },
    skillFocus: { type: String, default: 'Structured Reasoning' },
    safetyCategory: { type: String, default: 'general_classroom' },
    rubricVersionId: { type: Schema.Types.ObjectId, ref: 'RubricVersion', required: true },
    publishedStatus: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'draft',
      index: true,
    },
    hiddenBySchoolIds: { type: [Schema.Types.ObjectId], default: [] },
  },
  { timestamps: true }
);

export interface IRubricVersion extends Document {
  versionCode: string;
  gradeBand: GradeBand;
  status: 'draft' | 'published' | 'deprecated';
  dimensions: Array<{
    key: 'delivery' | 'structure' | 'reasoning' | 'evidence' | 'rebuttal' | 'respectful_communication';
    label: string;
    category: 'delivery' | 'content';
    descriptors: {
      Emerging: string;
      Developing: string;
      Proficient: string;
      Strong: string;
    };
  }>;
}

const RubricVersionSchema = new Schema<IRubricVersion>(
  {
    versionCode: { type: String, required: true, unique: true },
    gradeBand: {
      type: String,
      enum: ['upper_primary', 'lower_secondary', 'upper_secondary'],
      required: true,
    },
    status: { type: String, enum: ['draft', 'published', 'deprecated'], default: 'draft' },
    dimensions: [
      {
        key: { type: String, required: true },
        label: { type: String, required: true },
        category: { type: String, enum: ['delivery', 'content'], required: true },
        descriptors: {
          Emerging: { type: String, required: true },
          Developing: { type: String, required: true },
          Proficient: { type: String, required: true },
          Strong: { type: String, required: true },
        },
      },
    ],
  },
  { timestamps: true }
);

export interface IAssignment extends Document {
  classroomId: Types.ObjectId;
  schoolId: Types.ObjectId;
  activityId: Types.ObjectId;
  createdBy: Types.ObjectId;
  status: 'draft' | 'scheduled' | 'active' | 'due' | 'closed';
  dueAt?: Date | null;
  settings: {
    allowVoice: boolean;
    allowTyped: boolean;
  };
}

const AssignmentSchema = new Schema<IAssignment>(
  {
    classroomId: { type: Schema.Types.ObjectId, ref: 'Classroom', required: true, index: true },
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    activityId: { type: Schema.Types.ObjectId, ref: 'Activity', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'active', 'due', 'closed'],
      default: 'active',
    },
    dueAt: { type: Date, default: null },
    settings: {
      allowVoice: { type: Boolean, default: true },
      allowTyped: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export const Activity = mongoose.model<IActivity>('Activity', ActivitySchema);
export const RubricVersion = mongoose.model<IRubricVersion>('RubricVersion', RubricVersionSchema);
export const Assignment = mongoose.model<IAssignment>('Assignment', AssignmentSchema);

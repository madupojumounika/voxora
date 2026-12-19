import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type UserRole =
  | 'student'
  | 'teacher'
  | 'school_admin'
  | 'content_admin'
  | 'platform_admin';
export type GradeBand = 'upper_primary' | 'lower_secondary' | 'upper_secondary';
export type ConsentStatus = 'pending' | 'granted' | 'revoked';

export interface ISchool extends Document {
  name: string;
  countryCode: string;
  locale: string;
  timezone: string;
  gradeLabelMap: Record<string, GradeBand>;
  audioRetentionDays: number;
  enabledDebateFormats: string[];
  status: 'pilot' | 'active' | 'suspended' | 'archived';
  createdAt: Date;
}

const SchoolSchema = new Schema<ISchool>(
  {
    name: { type: String, required: true, trim: true },
    countryCode: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },
    locale: { type: String, required: true, default: 'en-US' },
    timezone: { type: String, required: true, default: 'UTC' },
    gradeLabelMap: {
      type: Schema.Types.Mixed,
      default: {
        'Grade 5': 'upper_primary',
        'Grade 6': 'upper_primary',
        'Grade 7': 'lower_secondary',
        'Grade 8': 'lower_secondary',
        'Grade 9': 'lower_secondary',
        'Grade 10': 'upper_secondary',
        'Grade 11': 'upper_secondary',
        'Grade 12': 'upper_secondary',
      },
    },
    audioRetentionDays: { type: Number, default: 30, min: 1, max: 90 },
    enabledDebateFormats: { type: [String], default: ['3_turn_structured'] },
    status: { type: String, enum: ['pilot', 'active', 'suspended', 'archived'], default: 'pilot' },
  },
  { timestamps: true }
);

export interface IUser extends Document {
  schoolId: Types.ObjectId | null;
  email: string;
  passwordHash: string;
  role: UserRole;
  displayName: string;
  gradeBand?: GradeBand;
  locale: string;
  language: string;
  learningGoal?: string;
  onboardingCompleted: boolean;
  consentStatus: ConsentStatus;
  status: 'active' | 'suspended';
  tokenVersion: number;
  cmsPermissions?: string[];
  createdAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', default: null, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['student', 'teacher', 'school_admin', 'content_admin', 'platform_admin'],
      required: true,
      index: true,
    },
    displayName: { type: String, required: true, trim: true },
    gradeBand: {
      type: String,
      enum: ['upper_primary', 'lower_secondary', 'upper_secondary'],
    },
    locale: { type: String, default: 'en-US' },
    language: { type: String, default: 'en' },
    learningGoal: { type: String, default: '' },
    onboardingCompleted: { type: Boolean, default: false },
    consentStatus: {
      type: String,
      enum: ['pending', 'granted', 'revoked'],
      default: 'pending',
    },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    tokenVersion: { type: Number, default: 0 },
    cmsPermissions: { type: [String], default: [] },
  },
  { timestamps: true }
);

export interface IClassroom extends Document {
  schoolId: Types.ObjectId;
  teacherId: Types.ObjectId;
  name: string;
  gradeBand: GradeBand;
  inviteCodeHash: string;
  inviteCodeHint: string;
  inviteExpiresAt: Date;
  archivedAt?: Date | null;
}

const ClassroomSchema = new Schema<IClassroom>(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    gradeBand: {
      type: String,
      enum: ['upper_primary', 'lower_secondary', 'upper_secondary'],
      required: true,
    },
    inviteCodeHash: { type: String, required: true, index: true },
    inviteCodeHint: { type: String, required: true },
    inviteExpiresAt: { type: Date, required: true },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export interface IClassMembership extends Document {
  classroomId: Types.ObjectId;
  studentId: Types.ObjectId;
  status: 'active' | 'removed';
  joinedAt: Date;
}

const ClassMembershipSchema = new Schema<IClassMembership>({
  classroomId: { type: Schema.Types.ObjectId, ref: 'Classroom', required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['active', 'removed'], default: 'active' },
  joinedAt: { type: Date, default: Date.now },
});
ClassMembershipSchema.index({ classroomId: 1, studentId: 1 }, { unique: true });

export interface IGuardianConsent extends Document {
  studentId: Types.ObjectId;
  guardianRef: string;
  consentScope: string;
  policyVersion: string;
  status: ConsentStatus;
  recordedAt: Date;
}

const GuardianConsentSchema = new Schema<IGuardianConsent>({
  studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  guardianRef: { type: String, required: true },
  consentScope: { type: String, required: true, default: 'voice_and_ai_practice' },
  policyVersion: { type: String, required: true, default: 'v1.0-2026' },
  status: { type: String, enum: ['pending', 'granted', 'revoked'], required: true },
  recordedAt: { type: Date, default: Date.now },
});

export const School = mongoose.model<ISchool>('School', SchoolSchema);
export const User = mongoose.model<IUser>('User', UserSchema);
export const Classroom = mongoose.model<IClassroom>('Classroom', ClassroomSchema);
export const ClassMembership = mongoose.model<IClassMembership>('ClassMembership', ClassMembershipSchema);
export const GuardianConsent = mongoose.model<IGuardianConsent>('GuardianConsent', GuardianConsentSchema);

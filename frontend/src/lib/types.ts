export type UserRole = 'student' | 'teacher' | 'school_admin' | 'platform_admin';
export type GradeBand = 'upper_primary' | 'lower_secondary' | 'upper_secondary';
export type ProficiencyIndicator = 'Emerging' | 'Developing' | 'Proficient' | 'Strong' | 'Not Assessed';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  displayName: string;
  gradeBand?: GradeBand;
  locale: string;
  language: string;
  learningGoal?: string;
  onboardingCompleted: boolean;
  consentStatus: 'pending' | 'granted' | 'revoked';
  schoolId: string | null;
  schoolName?: string | null;
}

export interface Activity {
  _id: string;
  type: 'speaking' | 'argument_lab' | 'ai_debate';
  title: string;
  promptText: string;
  scaffoldBullets: string[];
  gradeBand: GradeBand;
  difficulty: 'starter' | 'standard' | 'challenge';
  skillFocus: string;
  publishedStatus: 'draft' | 'published' | 'archived';
}

export interface FeedbackReport {
  _id: string;
  sessionId: string;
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
    evaluatedAt: string;
  };
  teacherNote?: string;
  teacherOverride?: {
    dimension: string;
    indicator: ProficiencyIndicator;
    reason: string;
    updatedAt: string;
  } | null;
}

export const GRADE_BAND_LABELS: Record<GradeBand, string> = {
  upper_primary: 'Upper Primary (Grades 5–6)',
  lower_secondary: 'Lower Secondary (Grades 7–9)',
  upper_secondary: 'Upper Secondary (Grades 10–12)',
};

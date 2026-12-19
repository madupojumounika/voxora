export type UserRole =
  | 'student'
  | 'teacher'
  | 'school_admin'
  | 'platform_admin'
  | 'content_admin';
export type CmsPermission =
  | 'pages'
  | 'services'
  | 'blog'
  | 'careers'
  | 'clients'
  | 'testimonials'
  | 'faqs'
  | 'legal'
  | 'media'
  | 'enquiries'
  | 'settings'
  | 'publish';

export const CMS_PERMISSION_OPTIONS: Array<{
  key: CmsPermission;
  label: string;
  description: string;
}> = [
  { key: 'settings', label: 'Site Settings', description: 'Brand info, tagline, contact & SEO defaults' },
  { key: 'pages', label: 'Pages & Sections', description: 'Edit landing & corporate page sections' },
  { key: 'services', label: 'Services / Products', description: 'Manage service & product offerings' },
  { key: 'blog', label: 'Blog / Insights', description: 'Author & update articles' },
  { key: 'careers', label: 'Careers & Applicants', description: 'Manage job openings & resumes' },
  { key: 'clients', label: 'Clients & Partners', description: 'Verified partner profiles & logos' },
  { key: 'testimonials', label: 'Testimonials', description: 'Verified educator & partner quotes' },
  { key: 'faqs', label: 'FAQs', description: 'Manage FAQ categories & answers' },
  { key: 'legal', label: 'Legal Policies', description: 'Privacy Policy & Terms drafts' },
  { key: 'enquiries', label: 'Contact Enquiries', description: 'View & triage inbound enquiries' },
  { key: 'media', label: 'Media Library', description: 'Upload, replace & delete media assets' },
  { key: 'publish', label: 'Publish Authority', description: 'Publish/unpublish live public content' },
];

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
  cmsPermissions?: CmsPermission[];
}

export function getDefaultDashboardRoute(user: Pick<AuthUser, 'role' | 'onboardingCompleted'>): string {
  if (user.role === 'student') {
    return user.onboardingCompleted ? '/student' : '/onboarding';
  }
  if (user.role === 'teacher') return '/teacher/classes';
  if (user.role === 'school_admin') return '/admin/school';
  if (user.role === 'content_admin') return '/admin/cms';
  return '/admin/platform';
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

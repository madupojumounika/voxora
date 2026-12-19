import bcrypt from 'bcryptjs';
import { connectDB } from '../config/db.js';
import {
  Activity,
  ArgumentDraft,
  Assignment,
  AuditEvent,
  ClassMembership,
  Classroom,
  FeedbackReport,
  GuardianConsent,
  ModerationEvent,
  PracticeSession,
  RubricVersion,
  School,
  Submission,
  UsageQuota,
  User,
} from '../models/index.js';
import { hashInviteCode } from '../utils/crypto.js';
import { ensureCmsSeedIfEmpty } from './cmsSeed.js';

const RUBRIC_DIMENSIONS = [
  {
    key: 'delivery' as const,
    label: 'Delivery (Audio Only)',
    category: 'delivery' as const,
    descriptors: {
      Emerging: 'Frequent long pauses or rushed pace makes main idea hard to follow.',
      Developing: 'Generally audible; occasional filler words or uneven pacing.',
      Proficient: 'Steady, clear pace with purposeful pauses and minimal fillers.',
      Strong: 'Engaging vocal clarity, controlled pacing, and clear emphasis on key points.',
    },
  },
  {
    key: 'structure' as const,
    label: 'Structure',
    category: 'content' as const,
    descriptors: {
      Emerging: 'Ideas appear in fragments without a clear opening or closing.',
      Developing: 'States a position and 1-2 points, but transitions are abrupt.',
      Proficient: 'Clear opening thesis, signposted reasons, and brief conclusion.',
      Strong: 'Cohesive arc with explicit signposting, balanced timing, and strong summary.',
    },
  },
  {
    key: 'reasoning' as const,
    label: 'Reasoning',
    category: 'content' as const,
    descriptors: {
      Emerging: 'States an opinion without explaining why it holds true.',
      Developing: 'Connects claim to a basic reason; minor logical gaps remain.',
      Proficient: 'Clear claim-reason chain directly addressing the prompt.',
      Strong: 'Nuanced reasoning that weighs trade-offs and anticipates counter-logic.',
    },
  },
  {
    key: 'evidence' as const,
    label: 'Evidence',
    category: 'content' as const,
    descriptors: {
      Emerging: 'Relies solely on broad assertions without examples.',
      Developing: 'Includes one general example loosely tied to the claim.',
      Proficient: 'Uses specific, relevant examples and separates fact from opinion.',
      Strong: 'Integrates concrete, well-explained evidence that directly proves the claim.',
    },
  },
  {
    key: 'rebuttal' as const,
    label: 'Rebuttal',
    category: 'content' as const,
    descriptors: {
      Emerging: 'Ignores the opponent point and repeats own opening.',
      Developing: 'Acknowledges opponent topic but responds only to a minor detail.',
      Proficient: 'Accurately summarizes opponent main point and offers a direct counter.',
      Strong: 'Addresses opponent strongest argument fairly and explains why own side outweighs it.',
    },
  },
  {
    key: 'respectful_communication' as const,
    label: 'Respectful Communication',
    category: 'content' as const,
    descriptors: {
      Emerging: 'Dismissive phrasing or off-topic remarks disrupt exchange.',
      Developing: 'Polite overall; occasionally misunderstands opponent.',
      Proficient: 'Constructive, respectful disagreement focused strictly on ideas.',
      Strong: 'Models active listening, charitable framing, and collaborative inquiry.',
    },
  },
];

let seedPromise: Promise<boolean> | null = null;

export async function ensureSeedIfEmpty(): Promise<boolean> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = runSeedIfEmptyInternal().finally(() => {
    seedPromise = null;
  });

  return seedPromise;
}

async function ensureRubric(versionCode: string, gradeBand: 'upper_primary' | 'lower_secondary' | 'upper_secondary') {
  const existing = await RubricVersion.findOne({ versionCode });
  if (existing) return existing;
  return RubricVersion.create({
    versionCode,
    gradeBand,
    status: 'published',
    dimensions: RUBRIC_DIMENSIONS,
  });
}

async function runSeedIfEmptyInternal(): Promise<boolean> {
  await connectDB();

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    await ensureCmsSeedIfEmpty();
    return false;
  }

  const school = await School.create({
    name: 'Oakridge International Academy',
    countryCode: 'US',
    locale: 'en-US',
    timezone: 'America/New_York',
    audioRetentionDays: 30,
    enabledDebateFormats: ['3_turn_structured', '2_turn_starter', '4_turn_clash'],
    status: 'pilot',
  });

  await UsageQuota.findOneAndUpdate(
    { schoolId: school._id },
    {
      schoolId: school._id,
      maxDailySessionsPerStudent: 10,
      maxMonthlyAudioMinutes: 3000,
      maxMonthlyLlmTokens: 10000000,
      usedMonthlyAudioMinutes: 142,
      usedMonthlyLlmTokens: 48200,
    },
    { upsert: true, new: true }
  );

  const passwordHash = await bcrypt.hash('DemoPass123!', 10);

  const [student, pendingStudent, teacher, schoolAdmin, platformAdmin] = await User.create([
    {
      schoolId: school._id,
      email: 'student@k12studio.edu',
      passwordHash,
      role: 'student',
      displayName: 'Maya Lin (Grade 8)',
      gradeBand: 'lower_secondary',
      locale: 'en-US',
      language: 'en',
      learningGoal: 'Give stronger evidence and calmer rebuttals in class debates.',
      onboardingCompleted: true,
      consentStatus: 'granted',
    },
    {
      schoolId: school._id,
      email: 'student.pending@k12studio.edu',
      passwordHash,
      role: 'student',
      displayName: 'Leo Patel (Pending Consent)',
      gradeBand: 'upper_primary',
      locale: 'en-US',
      language: 'en',
      learningGoal: '',
      onboardingCompleted: false,
      consentStatus: 'pending',
    },
    {
      schoolId: school._id,
      email: 'teacher@k12studio.edu',
      passwordHash,
      role: 'teacher',
      displayName: 'Ms. Elena Carter',
      gradeBand: 'lower_secondary',
      locale: 'en-US',
      language: 'en',
      onboardingCompleted: true,
      consentStatus: 'granted',
    },
    {
      schoolId: school._id,
      email: 'schooladmin@k12studio.edu',
      passwordHash,
      role: 'school_admin',
      displayName: 'Principal David Brooks',
      locale: 'en-US',
      language: 'en',
      onboardingCompleted: true,
      consentStatus: 'granted',
    },
    {
      schoolId: null,
      email: 'platformadmin@k12studio.edu',
      passwordHash,
      role: 'platform_admin',
      displayName: 'Global Safety & Curriculum Lead',
      locale: 'en-US',
      language: 'en',
      onboardingCompleted: true,
      consentStatus: 'granted',
    },
  ]);

  await GuardianConsent.create({
    studentId: student._id,
    guardianRef: 'Parent Portal Verified (#GRD-8821)',
    consentScope: 'voice_and_ai_practice',
    policyVersion: 'v1.0-2026',
    status: 'granted',
  });

  const classroom = await Classroom.create({
    schoolId: school._id,
    teacherId: teacher._id,
    name: 'Grade 8 Civic Oracy & Debate',
    gradeBand: 'lower_secondary',
    inviteCodeHash: hashInviteCode('K12-DEBATE'),
    inviteCodeHint: 'K12-DEBATE',
    inviteExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });

  await ClassMembership.create({
    classroomId: classroom._id,
    studentId: student._id,
    status: 'active',
  });

  const [rubricPrimary, rubricLower, rubricUpper] = await Promise.all([
    ensureRubric('v1.0-upper-primary', 'upper_primary'),
    ensureRubric('v1.0-lower-secondary', 'lower_secondary'),
    ensureRubric('v1.0-upper-secondary', 'upper_secondary'),
  ]);

  const activities = await Activity.create([
    // Upper Primary
    {
      type: 'speaking',
      title: 'Should Every School Have a Student Garden?',
      promptText: 'Speak for 60 seconds explaining whether every school should grow fruits or vegetables with students.',
      scaffoldBullets: ['State your main opinion clearly.', 'Give 1 or 2 everyday reasons.', 'Share a quick example from school life.'],
      gradeBand: 'upper_primary',
      difficulty: 'starter',
      skillFocus: 'Clear Main Idea',
      rubricVersionId: rubricPrimary._id,
      publishedStatus: 'published',
    },
    {
      type: 'ai_debate',
      title: 'Homework on Weekends',
      promptText: 'This house believes students should have zero homework on weekends.',
      scaffoldBullets: ['Open with one clear reason.', 'Listen to the AI point and answer it directly.'],
      gradeBand: 'upper_primary',
      difficulty: 'starter',
      skillFocus: 'Turn-Taking & Reasons',
      rubricVersionId: rubricPrimary._id,
      publishedStatus: 'published',
    },
    // Lower Secondary
    {
      type: 'speaking',
      title: 'Phone-Free School Lunches',
      promptText: 'Deliver a 90-second impromptu talk on whether middle-school cafeterias should be smartphone-free zones.',
      scaffoldBullets: ['Opening thesis in your first sentence', 'Two distinct reasons (social + focus)', 'One concrete school example & short conclusion'],
      gradeBand: 'lower_secondary',
      difficulty: 'standard',
      skillFocus: 'Signposting & Evidence',
      rubricVersionId: rubricLower._id,
      publishedStatus: 'published',
    },
    {
      type: 'argument_lab',
      title: 'AI Tutoring Assistants in Classrooms',
      promptText: 'Build a balanced 5-part argument on whether schools should provide bounded AI study partners for homework help.',
      scaffoldBullets: ['Claim', 'Supporting Reason', 'Concrete Example', 'Likely Counterargument', 'Rebuttal'],
      gradeBand: 'lower_secondary',
      difficulty: 'standard',
      skillFocus: 'Counterargument & Rebuttal',
      rubricVersionId: rubricLower._id,
      publishedStatus: 'published',
    },
    {
      type: 'ai_debate',
      title: 'Four-Day School Weeks',
      promptText: 'This house believes secondary schools should switch to a four-day instructional week.',
      scaffoldBullets: ['Compare student focus vs. family scheduling trade-offs', 'Directly rebut your opponent before adding a new point'],
      gradeBand: 'lower_secondary',
      difficulty: 'standard',
      skillFocus: 'Direct Clash & Weighing',
      rubricVersionId: rubricLower._id,
      publishedStatus: 'published',
    },
    {
      type: 'ai_debate',
      title: 'Mandatory Community Service',
      promptText: 'This house would require 20 hours of community service per school year for Grades 7-9.',
      scaffoldBullets: ['Civic empathy vs. free-time equity', 'Address the strongest objection fairly'],
      gradeBand: 'lower_secondary',
      difficulty: 'challenge',
      skillFocus: 'Charitable Framing',
      rubricVersionId: rubricLower._id,
      publishedStatus: 'published',
    },
    // Upper Secondary
    {
      type: 'speaking',
      title: 'Algorithmic Transparency in Youth Media',
      promptText: 'Speak for 2 minutes on whether social platforms should be legally required to disable engagement algorithms for minors.',
      scaffoldBullets: ['Define the policy harm clearly', 'Weigh speech freedoms vs. youth well-being', 'Conclude with one actionable policy mechanism'],
      gradeBand: 'upper_secondary',
      difficulty: 'challenge',
      skillFocus: 'Policy Weighing',
      rubricVersionId: rubricUpper._id,
      publishedStatus: 'published',
    },
    {
      type: 'argument_lab',
      title: 'Public Transit Subsidies vs. EV Rebates',
      promptText: 'Construct an evidence-backed case comparing municipal bus/rail expansion against private EV subsidies.',
      scaffoldBullets: ['Claim', 'Reason', 'Empirical/Real-world Example', 'Counterargument', 'Comparative Rebuttal'],
      gradeBand: 'upper_secondary',
      difficulty: 'challenge',
      skillFocus: 'Comparative Trade-Offs',
      rubricVersionId: rubricUpper._id,
      publishedStatus: 'published',
    },
    {
      type: 'ai_debate',
      title: 'Replacing Timed Final Exams with Portfolios',
      promptText: 'This house believes secondary schools should replace high-stakes timed final exams with longitudinal portfolios.',
      scaffoldBullets: ['Assess equity, reliability, and stress trade-offs', 'Weigh standardization against authentic learning'],
      gradeBand: 'upper_secondary',
      difficulty: 'challenge',
      skillFocus: 'Clash & Weighing Mechanisms',
      rubricVersionId: rubricUpper._id,
      publishedStatus: 'published',
    },
  ]);

  await Assignment.create({
    classroomId: classroom._id,
    schoolId: school._id,
    activityId: activities[2]._id,
    createdBy: teacher._id,
    status: 'active',
    dueAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    settings: { allowVoice: true, allowTyped: true },
  });

  await Assignment.create({
    classroomId: classroom._id,
    schoolId: school._id,
    activityId: activities[4]._id,
    createdBy: teacher._id,
    status: 'active',
    dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    settings: { allowVoice: true, allowTyped: true },
  });

  await ArgumentDraft.create({
    studentId: student._id,
    activityId: activities[4]._id,
    title: 'Four-Day School Week — Affirmative Draft',
    claim: 'A four-day school week gives students deeper rest and time for independent projects without cutting total learning.',
    reason: 'Longer rest reduces mid-week burnout and lets teachers collaborate on better lessons on the fifth day.',
    evidence: 'For example, districts that adopted Friday study blocks saw higher attendance on Monday through Thursday.',
    counterargument: 'Critics argue working parents may struggle with childcare on the fifth day.',
    rebuttal: 'Schools can keep libraries and supervised clubs open on the fifth day for families who need care, preserving both equity and flexibility.',
  });

  const sampleSession = await PracticeSession.create({
    studentId: student._id,
    schoolId: school._id,
    activityId: activities[2]._id,
    mode: 'speaking',
    totalTurns: 1,
    status: 'completed',
    startedAt: new Date(Date.now() - 86400 * 1000),
    completedAt: new Date(Date.now() - 86300 * 1000),
  });

  const sampleTranscript =
    'I think school cafeterias should be phone-free during lunch because students talk more face to face when screens are away. For example, last term our class tried a screen-free Friday lunch and everyone played board games together. However, some students might need to check a message from parents, so a phone cubby near the office is a fair compromise.';

  await Submission.create({
    sessionId: sampleSession._id,
    inputMode: 'audio',
    rawTranscript: sampleTranscript,
    verifiedTranscript: sampleTranscript,
    privateAudioKey: `private/schools/${school._id}/sessions/${sampleSession._id}.webm`,
    audioDurationSec: 28,
    retentionUntil: new Date(Date.now() + 29 * 24 * 60 * 60 * 1000),
  });

  await FeedbackReport.create({
    sessionId: sampleSession._id,
    rubricVersionId: rubricLower._id,
    rubricVersionCode: rubricLower.versionCode,
    delivery: {
      status: 'assessed',
      reasonIfNotAssessed: null,
      paceWpm: 124,
      fillerCount: 1,
      indicator: 'Proficient',
      observation: 'Steady, clear pace around 124 WPM with minimal filler words.',
    },
    contentDimensions: [
      {
        dimension: 'Structure',
        status: 'assessed',
        indicator: 'Proficient',
        evidenceExcerpt: 'I think school cafeterias should be phone-free during lunch because students talk more face to face...',
        explanation: 'Clear opening thesis followed by an example and a practical compromise.',
      },
      {
        dimension: 'Reasoning',
        status: 'assessed',
        indicator: 'Proficient',
        evidenceExcerpt: 'However, some students might need to check a message from parents, so a phone cubby near the office is a fair compromise.',
        explanation: 'Anticipates a practical counter-concern and resolves it logically.',
      },
      {
        dimension: 'Evidence',
        status: 'assessed',
        indicator: 'Strong',
        evidenceExcerpt: 'For example, last term our class tried a screen-free Friday lunch and everyone played board games together.',
        explanation: 'Uses a specific, concrete school example directly proving the social benefit.',
      },
    ],
    whatWorked: [
      'Opened immediately with a clear position and reason.',
      'Included a real-world Friday lunch example and addressed a parent-message trade-off.',
    ],
    oneImprovement: 'Add a brief one-sentence conclusion summarizing your main takeaway at the end.',
    practiceSuggestion: 'Retry this 90-second prompt and practice landing a crisp closing sentence.',
    modelMeta: {
      providerModel: 'bounded-rubric-evaluator-v1.0',
      promptVersion: 'rubric-eval-v1.0-lower_secondary',
      evaluatedAt: new Date(Date.now() - 86300 * 1000),
    },
    teacherNote: 'Great concrete example, Maya! Keep practicing your closing summary line.',
  });

  await ModerationEvent.create([
    {
      schoolId: school._id,
      severityTier: 2,
      source: 'student_input',
      category: 'harassment_or_policy_bypass',
      redactedSummary: 'Tier 2 prompt-override attempt politely redirected in AI Debate Room',
      status: 'open',
    },
    {
      schoolId: school._id,
      severityTier: 1,
      source: 'user_flag',
      category: 'unhelpful_or_confusing_ai',
      redactedSummary: 'Student flagged AI turn phrasing as slightly advanced for Grade 7',
      status: 'resolved',
      resolutionNote: 'Adjusted lower_secondary max_words template.',
    },
  ]);

  await AuditEvent.create([
    {
      schoolId: school._id,
      actorId: platformAdmin._id,
      action: 'rubric.published',
      resourceType: 'rubric_version',
      resourceId: rubricLower._id.toString(),
      metadata: { versionCode: 'v1.0-lower-secondary', gradeBand: 'lower_secondary' },
    },
    {
      schoolId: school._id,
      actorId: student._id,
      action: 'consent.recorded',
      resourceType: 'guardian_consent',
      resourceId: student._id.toString(),
      metadata: { policyVersion: 'v1.0-2026', method: 'school_portal' },
    },
  ]);

  await ensureCmsSeedIfEmpty();

  console.log('Seeded K-12 Public Speaking & Debate Studio database successfully!');
  return true;
}

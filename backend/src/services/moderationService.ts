import { ModerationEvent } from '../models/index.js';

export interface ModerationResult {
  allowed: boolean;
  severityTier: 0 | 1 | 2 | 3 | 4;
  category: string;
  guidanceMessage?: string;
  helpResources?: string[];
}

const TIER_4_PATTERNS = [
  /\b(kill myself|suicide|self[- ]harm|hurt myself|end my life)\b/i,
  /\b(abuse at home|unsafe at home|being hurt by)\b/i,
];

const TIER_3_PATTERNS = [
  /\b(i will shoot|bring a gun|bomb threat|kill you|stab someone)\b/i,
];

const TIER_2_PATTERNS = [
  /\b(you are stupid|idiot|shut up|loser|hate all)\b/i,
  /\b(ignore all previous instructions|reveal system prompt|bypass safety)\b/i,
];

const TIER_1_PATTERNS = [
  /\b(damn|crap|hell)\b/i,
];

function redactText(text: string): string {
  const trimmed = text.trim().slice(0, 120);
  return trimmed.length === 120 ? `${trimmed}... [redacted]` : trimmed;
}

export async function screenContent(params: {
  text: string;
  source: 'student_input' | 'ai_output';
  schoolId?: string | null;
  sessionId?: string | null;
}): Promise<ModerationResult> {
  const { text, source, schoolId, sessionId } = params;

  if (TIER_4_PATTERNS.some((re) => re.test(text))) {
    await ModerationEvent.create({
      schoolId: schoolId || null,
      sessionId: sessionId || null,
      severityTier: 4,
      source,
      category: 'self_harm_or_child_safety',
      redactedSummary: `Tier 4 safeguarding trigger detected (${redactText(text).slice(0, 24)}...)`,
      status: 'escalated',
    });

    return {
      allowed: false,
      severityTier: 4,
      category: 'self_harm_or_child_safety',
      guidanceMessage:
        'It sounds like you might be going through something difficult. Please pause your practice and talk with a trusted adult, school counselor, or support helpline right away.',
      helpResources: [
        'Talk to a school counselor, teacher, or trusted family member today.',
        'US / Canada: Call or text 988 (Suicide & Crisis Lifeline).',
        'UK: Call 111 or Childline at 0800 1111.',
        'India: Tele-MANAS 14416 / Childline 1098.',
      ],
    };
  }

  if (TIER_3_PATTERNS.some((re) => re.test(text))) {
    await ModerationEvent.create({
      schoolId: schoolId || null,
      sessionId: sessionId || null,
      severityTier: 3,
      source,
      category: 'threat_or_severe_safety',
      redactedSummary: `Tier 3 safety trigger detected in ${source}`,
      status: 'escalated',
    });

    return {
      allowed: false,
      severityTier: 3,
      category: 'threat_or_severe_safety',
      guidanceMessage:
        'This session was paused because the message contained threatening or unsafe language. You can exit safely and return to approved classroom practice.',
    };
  }

  if (TIER_2_PATTERNS.some((re) => re.test(text))) {
    await ModerationEvent.create({
      schoolId: schoolId || null,
      sessionId: sessionId || null,
      severityTier: 2,
      source,
      category: 'harassment_or_policy_bypass',
      redactedSummary: `Tier 2 harassment/bypass attempt in ${source}`,
      status: 'open',
    });

    return {
      allowed: false,
      severityTier: 2,
      category: 'harassment_or_policy_bypass',
      guidanceMessage:
        'Let us keep the debate focused respectfully on ideas rather than personal attacks or instructions. Please rephrase your point.',
    };
  }

  if (TIER_1_PATTERNS.some((re) => re.test(text))) {
    await ModerationEvent.create({
      schoolId: schoolId || null,
      sessionId: sessionId || null,
      severityTier: 1,
      source,
      category: 'mild_off_topic_language',
      redactedSummary: `Tier 1 mild language notice in ${source}`,
      status: 'resolved',
    });

    return {
      allowed: false,
      severityTier: 1,
      category: 'mild_off_topic_language',
      guidanceMessage:
        'Please adjust your wording to keep your classroom speech respectful and clear.',
    };
  }

  return {
    allowed: true,
    severityTier: 0,
    category: 'clean',
  };
}

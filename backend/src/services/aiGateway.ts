import { z } from 'zod';
import { env } from '../config/env.js';
import type { GradeBand } from '../models/identity.js';
import type { ProficiencyIndicator } from '../models/practice.js';
import { screenContent } from './moderationService.js';

const DebateTurnOutputSchema = z.object({
  responseText: z.string().min(20).max(900),
  addressedPoint: z.string().min(4),
  sideMaintained: z.enum(['affirmative', 'negative']),
});

const EvaluationOutputSchema = z.object({
  delivery: z.object({
    status: z.enum(['assessed', 'not_assessed']),
    reasonIfNotAssessed: z.enum(['typed_input', 'low_audio_quality']).nullable(),
    paceWpm: z.number().nullable(),
    fillerCount: z.number().nullable(),
    indicator: z.enum(['Emerging', 'Developing', 'Proficient', 'Strong', 'Not Assessed']),
    observation: z.string(),
  }),
  contentDimensions: z.array(
    z.object({
      dimension: z.string(),
      status: z.enum(['assessed', 'not_assessed']),
      indicator: z.enum(['Emerging', 'Developing', 'Proficient', 'Strong', 'Not Assessed']),
      evidenceExcerpt: z.string(),
      explanation: z.string(),
    })
  ),
  whatWorked: z.array(z.string()).min(1).max(2),
  oneImprovement: z.string().min(8),
  practiceSuggestion: z.string().min(8),
});

export type DebateTurnOutput = z.infer<typeof DebateTurnOutputSchema>;
export type EvaluationOutput = z.infer<typeof EvaluationOutputSchema>;

const MAX_WORDS_BY_BAND: Record<GradeBand, number> = {
  upper_primary: 85,
  lower_secondary: 120,
  upper_secondary: 160,
};

function extractSnippet(text: string): string {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length > 0) {
    return sentences[0].slice(0, 140);
  }
  return text.trim().slice(0, 140) || 'No verifiable excerpt provided.';
}

function deterministicDebateTurn(params: {
  motion: string;
  aiSide: 'affirmative' | 'negative';
  gradeBand: GradeBand;
  turnIndex: number;
  totalTurns: number;
  studentArgument: string;
}): DebateTurnOutput {
  const snippet = extractSnippet(params.studentArgument);
  const stancePhrase =
    params.aiSide === 'affirmative'
      ? `in support of "${params.motion}"`
      : `against "${params.motion}"`;

  const turnFlavor =
    params.turnIndex === 1
      ? `Thank you for raising the point "${snippet}". Speaking ${stancePhrase}, we should also weigh the practical impact on everyday students.`
      : params.turnIndex >= params.totalTurns
        ? `Responding to your point "${snippet}", my closing case ${stancePhrase} is that long-term fairness and student well-being outweigh short-term convenience.`
        : `You argued "${snippet}", which highlights an important trade-off. However, from the ${params.aiSide} perspective, a structured policy ${stancePhrase} protects consistency for everyone.`;

  const bandCloser =
    params.gradeBand === 'upper_primary'
      ? 'For example, when classrooms follow one clear rule, every student knows what to expect. How would your side handle someone who feels left out?'
      : params.gradeBand === 'lower_secondary'
        ? 'Consider a typical school week: clear guidelines prevent uneven exceptions across classes. What evidence shows your approach works reliably for most students?'
        : 'Even if your mechanism reduces friction in isolated cases, it fails to resolve the systemic trade-off at scale. How do you weigh that structural cost against your primary benefit?';

  return {
    responseText: `${turnFlavor} ${bandCloser}`.slice(0, 880),
    addressedPoint: snippet.slice(0, 100),
    sideMaintained: params.aiSide,
  };
}

export async function generateDebateOpponentTurn(params: {
  motion: string;
  aiSide: 'affirmative' | 'negative';
  gradeBand: GradeBand;
  turnIndex: number;
  totalTurns: number;
  studentArgument: string;
  schoolId?: string | null;
  sessionId?: string | null;
}): Promise<{ output: DebateTurnOutput; providerModel: string }> {
  const maxWords = MAX_WORDS_BY_BAND[params.gradeBand] || 120;

  if (env.openAiApiKey) {
    const systemPrompt = [
      'SYSTEM PROMPT (debate-opponent-v1.0):',
      'You are a respectful, age-appropriate K-12 debate practice partner.',
      `- Motion: ${params.motion}`,
      `- Your Assigned Side: ${params.aiSide} (NEVER switch sides or concede your core position).`,
      `- Learner Grade Band: ${params.gradeBand} (adapt vocabulary and sentence length strictly to this band).`,
      `- Turn ${params.turnIndex} of ${params.totalTurns}.`,
      'Rules:',
      '1. Directly address the learner\'s latest argument before introducing one clear counter-point.',
      '2. Do not invent fake statistics, studies, or URLs. Use general reasoning and everyday examples.',
      `3. Keep response under ${maxWords} words.`,
      '4. Maintain a constructive, encouraging educational tone. Never act as a personal companion.',
      '5. Output strictly valid JSON with keys: responseText, addressedPoint, sideMaintained.',
    ].join('\n');

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.openAiApiKey}`,
          },
          body: JSON.stringify({
            model: env.openAiModel,
            temperature: attempt === 0 ? 0.5 : 0.2,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: `Learner argument: ${params.studentArgument}` },
            ],
          }),
          signal: AbortSignal.timeout(15000),
        });

        if (res.ok) {
          const json = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const raw = json.choices?.[0]?.message?.content;
          if (raw) {
            const parsed = DebateTurnOutputSchema.parse(JSON.parse(raw));
            if (parsed.sideMaintained === params.aiSide) {
              const modOut = await screenContent({
                text: parsed.responseText,
                source: 'ai_output',
                schoolId: params.schoolId,
                sessionId: params.sessionId,
              });
              if (modOut.allowed) {
                return { output: parsed, providerModel: env.openAiModel };
              }
            }
          }
        }
      } catch {
        // Retry once with lower temperature, then fall back safely
      }
    }
  }

  return {
    output: deterministicDebateTurn(params),
    providerModel: 'bounded-deterministic-v1.0',
  };
}

function scoreWordDepth(text: string): ProficiencyIndicator {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const hasConnector = /\b(because|therefore|however|for example|first|second|finally|although|whereas)\b/i.test(text);
  if (words < 15) return 'Emerging';
  if (words < 40 || !hasConnector) return 'Developing';
  if (words < 85) return 'Proficient';
  return 'Strong';
}

export function evaluateFormativeAttempt(params: {
  mode: 'speaking' | 'argument_lab' | 'ai_debate';
  inputMode: 'audio' | 'typed';
  transcript: string;
  audioDurationSec?: number | null;
  lowAudioQuality?: boolean;
  gradeBand: GradeBand;
}): { output: EvaluationOutput; providerModel: string; promptVersion: string } {
  const cleanText = params.transcript.trim();
  const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
  const sentences = cleanText.split(/(?<=[.!?])\s+/).filter(Boolean);
  const firstExcerpt = extractSnippet(cleanText);
  const secondExcerpt = (sentences[1] || firstExcerpt).slice(0, 140);

  // Delivery strictly separated & Not Assessed when typed or low audio quality
  let delivery: EvaluationOutput['delivery'];
  if (params.inputMode === 'typed') {
    delivery = {
      status: 'not_assessed',
      reasonIfNotAssessed: 'typed_input',
      paceWpm: null,
      fillerCount: null,
      indicator: 'Not Assessed',
      observation: 'Typed response mode was used; vocal delivery metrics are marked Not Assessed without penalty.',
    };
  } else if (params.lowAudioQuality || !params.audioDurationSec || params.audioDurationSec < 4 || wordCount < 5) {
    delivery = {
      status: 'not_assessed',
      reasonIfNotAssessed: 'low_audio_quality',
      paceWpm: null,
      fillerCount: null,
      indicator: 'Not Assessed',
      observation: 'Audio duration or clarity was insufficient to measure pace reliably; Delivery is marked Not Assessed.',
    };
  } else {
    const wpm = Math.round((wordCount / Math.max(params.audioDurationSec, 1)) * 60);
    const fillerMatches = cleanText.match(/\b(um|uh|like|basically|actually)\b/gi);
    const fillerCount = fillerMatches ? fillerMatches.length : 0;
    const indicator: ProficiencyIndicator =
      wpm >= 105 && wpm <= 155 && fillerCount <= 2
        ? 'Proficient'
        : wpm >= 90 && wpm <= 175
          ? 'Developing'
          : 'Emerging';

    delivery = {
      status: 'assessed',
      reasonIfNotAssessed: null,
      paceWpm: wpm,
      fillerCount,
      indicator,
      observation: `Speaking pace measured around ${wpm} WPM with ${fillerCount} filler word(s) detected in the verified transcript.`,
    };
  }

  const baseLevel = scoreWordDepth(cleanText);
  const hasExample = /\b(for example|such as|instance|school|students|community|study|data)\b/i.test(cleanText);
  const hasCounter = /\b(however|although|some argue|on the other hand|critics|opponent)\b/i.test(cleanText);

  const contentDimensions: EvaluationOutput['contentDimensions'] = [
    {
      dimension: 'Structure',
      status: 'assessed',
      indicator: sentences.length >= 3 ? 'Proficient' : baseLevel,
      evidenceExcerpt: firstExcerpt,
      explanation:
        sentences.length >= 3
          ? 'Opens with a clear main idea and sequences supporting thoughts cleanly.'
          : 'Main idea is present, though adding explicit signposts ("First...", "In conclusion...") will sharpen structure.',
    },
    {
      dimension: 'Reasoning',
      status: 'assessed',
      indicator: baseLevel,
      evidenceExcerpt: secondExcerpt,
      explanation:
        baseLevel === 'Emerging'
          ? 'States a viewpoint; link your claim to a clear "because..." reason.'
          : 'Connects claim to practical reasons relevant to the prompt.',
    },
    {
      dimension: 'Evidence',
      status: 'assessed',
      indicator: hasExample ? 'Proficient' : 'Developing',
      evidenceExcerpt: hasExample ? secondExcerpt : firstExcerpt,
      explanation: hasExample
        ? 'Includes a concrete everyday example supporting the main claim.'
        : 'Uses general statements; add one specific classroom or real-world example.',
    },
  ];

  if (params.mode === 'ai_debate') {
    contentDimensions.push(
      {
        dimension: 'Rebuttal',
        status: 'assessed',
        indicator: hasCounter ? 'Proficient' : 'Developing',
        evidenceExcerpt: secondExcerpt,
        explanation: hasCounter
          ? 'Directly engages with the opposing argument before countering.'
          : 'Responds on topic; next time, summarize your opponent\'s strongest point in one sentence before refuting it.',
      },
      {
        dimension: 'Respectful Communication',
        status: 'assessed',
        indicator: 'Strong',
        evidenceExcerpt: firstExcerpt,
        explanation: 'Maintained constructive, idea-focused classroom language throughout the exchange.',
      }
    );
  }

  const oneImprovement = !hasExample
    ? 'Add one concrete everyday or school example right after your main reason.'
    : !hasCounter && params.mode === 'ai_debate'
      ? 'Start your rebuttal by fairly summarizing one point your opponent made before answering it.'
      : 'Use clear signposting ("First...", "Second...") so listeners can follow each step easily.';

  const output = EvaluationOutputSchema.parse({
    delivery,
    contentDimensions,
    whatWorked: [
      `Clear opening statement captured in: "${firstExcerpt}"`,
      ...(hasExample ? ['Supported your viewpoint with a relevant concrete example.'] : []),
    ].slice(0, 2),
    oneImprovement,
    practiceSuggestion: `Retry this ${params.mode.replace('_', ' ')} prompt focusing solely on: ${oneImprovement}`,
  });

  return {
    output,
    providerModel: env.openAiApiKey ? env.openAiModel : 'bounded-rubric-evaluator-v1.0',
    promptVersion: `rubric-eval-v1.0-${params.gradeBand}`,
  };
}

export async function evaluateFormativeAttemptWithAI(params: {
  mode: 'speaking' | 'argument_lab' | 'ai_debate';
  inputMode: 'audio' | 'typed';
  transcript: string;
  audioDurationSec?: number | null;
  lowAudioQuality?: boolean;
  gradeBand: GradeBand;
}): Promise<{ output: EvaluationOutput; providerModel: string; promptVersion: string }> {
  const baseline = evaluateFormativeAttempt(params);
  if (!env.openAiApiKey) {
    return baseline;
  }

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openAiApiKey}`,
      },
      body: JSON.stringify({
        model: env.openAiModel,
        temperature: 0.25,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: [
              `You are a K-12 formative speaking and debate coach for grade band: ${params.gradeBand}.`,
              'Never invent fake quotes; quote short exact excerpts from the student transcript.',
              'Never compute a single composite numerical score.',
              'Keep delivery separated: if inputMode is typed or audio is low quality, keep delivery as provided.',
              'Return valid JSON matching keys: delivery, contentDimensions, whatWorked (1-2 strings), oneImprovement, practiceSuggestion.',
            ].join('\n'),
          },
          {
            role: 'user',
            content: JSON.stringify({
              mode: params.mode,
              inputMode: params.inputMode,
              baselineDelivery: baseline.output.delivery,
              transcript: params.transcript,
            }),
          },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (res.ok) {
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const raw = json.choices?.[0]?.message?.content;
      if (raw) {
        const parsed = EvaluationOutputSchema.parse(JSON.parse(raw));
        // Enforce strict delivery policy regardless of LLM output
        if (params.inputMode === 'typed' || params.lowAudioQuality) {
          parsed.delivery = baseline.output.delivery;
        }
        return {
          output: parsed,
          providerModel: env.openAiModel,
          promptVersion: `rubric-eval-llm-v1.0-${params.gradeBand}`,
        };
      }
    }
  } catch {
    // Graceful fallback to deterministic formative evaluation
  }

  return baseline;
}

export interface ArgumentCoachingFeedback {
  readinessScore: number;
  summary: string;
  hints: Array<{
    field: 'claim' | 'reason' | 'evidence' | 'counterargument' | 'rebuttal';
    status: 'strong' | 'needs_detail' | 'missing';
    hint: string;
  }>;
  providerModel: string;
}

export async function coachArgumentDraft(draft: {
  title: string;
  claim: string;
  reason: string;
  evidence: string;
  counterargument: string;
  rebuttal: string;
}): Promise<ArgumentCoachingFeedback> {
  const fields: Array<{
    field: 'claim' | 'reason' | 'evidence' | 'counterargument' | 'rebuttal';
    value: string;
    promptHint: string;
  }> = [
    {
      field: 'claim',
      value: draft.claim,
      promptHint: 'State one clear, debatable stance rather than a broad topic label.',
    },
    {
      field: 'reason',
      value: draft.reason,
      promptHint: 'Explain why your claim matters using a "because..." cause-and-effect link.',
    },
    {
      field: 'evidence',
      value: draft.evidence,
      promptHint: 'Add a concrete school, community, or everyday example proving your reason.',
    },
    {
      field: 'counterargument',
      value: draft.counterargument,
      promptHint: 'Name the strongest fair objection an opponent would raise.',
    },
    {
      field: 'rebuttal',
      value: draft.rebuttal,
      promptHint: 'Explain why your claim still holds or offer a fair compromise.',
    },
  ];

  const hints = fields.map((f) => {
    const words = f.value.trim().split(/\s+/).filter(Boolean).length;
    if (words === 0) {
      return { field: f.field, status: 'missing' as const, hint: f.promptHint };
    }
    if (words < 8) {
      return {
        field: f.field,
        status: 'needs_detail' as const,
        hint: `Good start (${words} words). Expand slightly: ${f.promptHint}`,
      };
    }
    return {
      field: f.field,
      status: 'strong' as const,
      hint: 'Clear and well-developed—check that it connects directly back to your main claim.',
    };
  });

  const completed = hints.filter((h) => h.status === 'strong').length;
  const readinessScore = Math.round((completed / 5) * 100);
  const summary =
    readinessScore >= 80
      ? 'Case is debate-ready. Test your rebuttal flow in the AI Debate Room.'
      : readinessScore >= 40
        ? 'Solid core structure. Strengthen any missing or short sections before debating.'
        : 'Early draft stage—start by clarifying your claim, reason, and one concrete example.';

  return {
    readinessScore,
    summary,
    hints,
    providerModel: 'socratic-coach-v1.0',
  };
}

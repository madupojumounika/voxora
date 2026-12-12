'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch, ApiClientError } from '@/lib/api';
import type { Activity, FeedbackReport } from '@/lib/types';

interface TurnItem {
  _id: string;
  speakerType: 'student' | 'ai';
  side: 'affirmative' | 'negative';
  turnIndex: number;
  content: string;
}

interface DraftNote {
  _id: string;
  title: string;
  claim: string;
  reason: string;
  evidence: string;
  counterargument: string;
  rebuttal: string;
}

function DebateRoomContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialActivityId = searchParams.get('activityId');
  const assignmentId = searchParams.get('assignmentId');
  const draftId = searchParams.get('draftId');

  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedActivityId, setSelectedActivityId] = useState('');
  const [studentSide, setStudentSide] = useState<'affirmative' | 'negative'>('affirmative');
  const [totalTurns, setTotalTurns] = useState<number>(3);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [turns, setTurns] = useState<TurnItem[]>([]);
  const [turnIndex, setTurnIndex] = useState(1);
  const [isReadyForDebrief, setIsReadyForDebrief] = useState(false);
  const [turnSecondsLeft, setTurnSecondsLeft] = useState(120);
  const [composerText, setComposerText] = useState('');
  const [showNotes, setShowNotes] = useState(true);
  const [draftNote, setDraftNote] = useState<DraftNote | null>(null);

  const [moderationBlock, setModerationBlock] = useState<{
    message: string;
    severityTier?: number;
    helpResources?: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ activities: Activity[] }>('/api/v1/activities?type=ai_debate')
      .then((res) => {
        setActivities(res.activities || []);
        const pick =
          res.activities.find((a) => a._id === initialActivityId)?._id ||
          res.activities[0]?._id ||
          '';
        setSelectedActivityId(pick);
      })
      .catch(() => {});

    apiFetch<{ drafts: DraftNote[] }>('/api/v1/arguments')
      .then((res) => {
        const picked =
          (draftId && res.drafts.find((d) => d._id === draftId)) || res.drafts[0] || null;
        setDraftNote(picked);
      })
      .catch(() => {});
  }, [user, initialActivityId, draftId]);

  useEffect(() => {
    if (!sessionId || isReadyForDebrief) return;
    const id = window.setInterval(() => setTurnSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [sessionId, isReadyForDebrief]);

  const activeActivity = activities.find((a) => a._id === selectedActivityId);

  async function startDebate() {
    setError(null);
    setModerationBlock(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ session: { _id: string } }>('/api/v1/sessions/debate', {
        method: 'POST',
        body: JSON.stringify({
          activityId: selectedActivityId,
          assignmentId: assignmentId || null,
          studentSide,
          totalTurns,
        }),
      });
      setSessionId(res.session._id);
      setTurns([]);
      setTurnIndex(1);
      setTurnSecondsLeft(120);
      setIsReadyForDebrief(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to start debate.');
    } finally {
      setBusy(false);
    }
  }

  async function sendTurn(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionId || composerText.trim().length < 5) return;
    setError(null);
    setModerationBlock(null);
    setBusy(true);
    try {
      const res = await apiFetch<{
        studentTurn: TurnItem;
        aiTurn: TurnItem;
        turnIndex: number;
        isReadyForDebrief: boolean;
      }>(`/api/v1/sessions/${sessionId}/turns`, {
        method: 'POST',
        body: JSON.stringify({ content: composerText, inputMode: 'typed' }),
      });

      setTurns((prev) => [...prev, res.studentTurn, res.aiTurn]);
      setComposerText('');
      setTurnIndex(Math.min(totalTurns, res.turnIndex + 1));
      setTurnSecondsLeft(120);
      setIsReadyForDebrief(res.isReadyForDebrief);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'MODERATION_BLOCKED') {
        setModerationBlock({
          message: err.message,
          severityTier: err.severityTier,
          helpResources: err.helpResources,
        });
      } else {
        setError(err instanceof ApiClientError ? err.message : 'Turn submission failed.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function finishDebate() {
    if (!sessionId) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ feedbackReport: FeedbackReport }>(
        `/api/v1/sessions/${sessionId}/evaluate`,
        {
          method: 'POST',
          body: JSON.stringify({ inputMode: 'typed' }),
        }
      );
      router.push(`/student/feedback/${res.feedbackReport._id}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not generate debate debrief.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSafeExit() {
    if (sessionId) {
      await apiFetch(`/api/v1/sessions/${sessionId}/safe-exit`, { method: 'POST' }).catch(() => {});
    }
    router.push('/student');
  }

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Header Bar with Persistent Safe Exit */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigoStudio-50 text-indigoStudio-700 capitalize">
                Your Side: {studentSide}
              </span>
              {sessionId && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  Turn {Math.min(turnIndex, totalTurns)} / {totalTurns}
                </span>
              )}
              {sessionId && !isReadyForDebrief && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {turnSecondsLeft}s left
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-bold">
              {activeActivity?.promptText || 'AI Debate Room'}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              <BookOpen className="h-3.5 w-3.5" />
              {showNotes ? 'Hide Argument Notes' : 'Show Argument Notes'}
            </button>
            <button
              type="button"
              onClick={handleSafeExit}
              className="px-4 py-2 rounded-xl border-2 border-rose-500 text-rose-700 font-bold text-xs hover:bg-rose-50"
            >
              Safe Exit
            </button>
          </div>
        </div>

        {moderationBlock && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-50 border border-rose-300 p-5 space-y-2 text-rose-900"
          >
            <div className="flex items-center gap-2 font-bold text-sm">
              <AlertTriangle className="h-5 w-5 text-rose-600" aria-hidden="true" />
              Safety Notice (Tier {moderationBlock.severityTier || 2})
            </div>
            <p className="text-sm">{moderationBlock.message}</p>
            {moderationBlock.helpResources && moderationBlock.helpResources.length > 0 && (
              <ul className="text-xs space-y-1 list-disc pl-5 pt-1">
                {moderationBlock.helpResources.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {!sessionId ? (
          <section className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="font-bold text-lg">Configure Debate Round</h2>
            <div>
              <label htmlFor="motion-select" className="block text-sm font-medium mb-1">
                Approved Debate Motion
              </label>
              <select
                id="motion-select"
                value={selectedActivityId}
                onChange={(e) => setSelectedActivityId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white"
              >
                {activities.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.title} — {a.promptText}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">Your Assigned Side</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['affirmative', 'negative'] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setStudentSide(side)}
                      className={`py-2 rounded-xl border text-xs font-semibold capitalize ${
                        studentSide === side
                          ? 'border-indigoStudio-600 bg-indigoStudio-50 text-indigoStudio-700'
                          : 'border-slate-200'
                      }`}
                    >
                      {side}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="round-len" className="block text-sm font-medium mb-1">
                  Round Length
                </label>
                <select
                  id="round-len"
                  value={totalTurns}
                  onChange={(e) => setTotalTurns(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value={2}>2 Turns (Starter)</option>
                  <option value={3}>3 Turns (Opening, Rebuttal, Closing)</option>
                  <option value={4}>4 Turns (Formal Clash)</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={busy || !selectedActivityId}
              onClick={startDebate}
              className="w-full py-3 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white font-semibold text-sm disabled:opacity-50"
            >
              {busy ? 'Starting Debate Room...' : 'Start Bounded AI Debate'}
            </button>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className={`${showNotes ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-4`}>
              {/* Chronological Turn Feed */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 min-h-[320px]">
                {turns.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-12">
                    Submit your Opening Statement below. The AI opponent will respond directly to your point while staying strictly on the{' '}
                    <strong>{studentSide === 'affirmative' ? 'negative' : 'affirmative'}</strong> side.
                  </p>
                ) : (
                  turns.map((turn) => (
                    <div
                      key={turn._id}
                      className={`rounded-2xl p-4 border ${
                        turn.speakerType === 'student'
                          ? 'bg-indigoStudio-50/70 border-indigoStudio-100 ml-4 sm:ml-8'
                          : 'bg-slate-50 border-slate-200 mr-4 sm:mr-8'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                        <span className="capitalize">
                          {turn.speakerType === 'student' ? 'You' : 'AI Practice Partner'} ({turn.side})
                        </span>
                        <span className="text-slate-500">Turn {turn.turnIndex}</span>
                      </div>
                      <p className="text-sm text-navy-900 leading-relaxed">{turn.content}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Composer or Debrief CTA */}
              {!isReadyForDebrief ? (
                <form onSubmit={sendTurn} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                  <label htmlFor="debate-composer" className="block text-xs font-semibold text-slate-600">
                    Turn {turnIndex} of {totalTurns} •{' '}
                    {turnIndex === 1
                      ? 'Opening Statement'
                      : turnIndex === totalTurns
                        ? 'Closing Statement'
                        : 'Direct Rebuttal'}
                  </label>
                  <textarea
                    id="debate-composer"
                    rows={3}
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    placeholder="Respond directly to your opponent's point and support your side..."
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy || composerText.trim().length < 5}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white text-sm font-semibold disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      {busy ? 'AI Partner Thinking...' : 'Submit Turn'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5 text-emerald-900">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                    <span className="text-sm font-semibold">
                      All {totalTurns} turns completed! Ready for your formative debate debrief.
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={finishDebate}
                    className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold"
                  >
                    {busy ? 'Generating Debrief...' : 'Generate Rubric Debrief'}
                  </button>
                </div>
              )}
            </div>

            {/* Collapsible Argument Lab Reference Drawer */}
            {showNotes && (
              <aside className="hidden lg:block bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-sm flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-indigoStudio-600" aria-hidden="true" />
                  Argument Lab Notes
                </h2>
                {draftNote ? (
                  <div className="space-y-2.5 text-xs">
                    <p className="font-semibold text-indigoStudio-700">{draftNote.title}</p>
                    <div>
                      <span className="font-semibold block text-slate-500">Claim</span>
                      <p className="text-slate-700">{draftNote.claim || '—'}</p>
                    </div>
                    <div>
                      <span className="font-semibold block text-slate-500">Evidence</span>
                      <p className="text-slate-700">{draftNote.evidence || '—'}</p>
                    </div>
                    <div>
                      <span className="font-semibold block text-slate-500">Rebuttal</span>
                      <p className="text-slate-700">{draftNote.rebuttal || '—'}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No saved Argument Lab drafts yet. Build one in Argument Lab to reference here!
                  </p>
                )}
              </aside>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function DebateRoomPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading Debate Room...</div>}>
      <DebateRoomContent />
    </Suspense>
  );
}

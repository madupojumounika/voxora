'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, Flag, Lock } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch, apiFetchBlobUrl, ApiClientError } from '@/lib/api';
import type { FeedbackReport, ProficiencyIndicator } from '@/lib/types';

export default function TeacherReviewPage() {
  const params = useParams<{ id: string }>();
  const { user, loading } = useAuth();
  const router = useRouter();

  const [report, setReport] = useState<FeedbackReport | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [hasAudio, setHasAudio] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [studentName, setStudentName] = useState('');
  const [activityTitle, setActivityTitle] = useState('');
  const [transcript, setTranscript] = useState('');
  const [teacherNote, setTeacherNote] = useState('');
  const [overrideDim, setOverrideDim] = useState('Reasoning');
  const [overrideInd, setOverrideInd] = useState<ProficiencyIndicator>('Proficient');
  const [overrideReason, setOverrideReason] = useState('');
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagSummary, setFlagSummary] = useState('');
  const [flagSaved, setFlagSaved] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || !params.id) return;
    let objectUrlToRevoke: string | null = null;
    apiFetch<{
      report: FeedbackReport;
      session: { _id: string; studentId?: { displayName: string }; activityId?: { title: string } };
      submission?: { verifiedTranscript?: string; privateAudioKey?: string | null };
    }>(`/api/v1/teacher/reviews/${params.id}`)
      .then(async (res) => {
        setReport(res.report);
        setSessionId(res.session?._id || null);
        const audioAvailable = Boolean(res.submission?.privateAudioKey);
        setHasAudio(audioAvailable);
        setStudentName(res.session?.studentId?.displayName || 'Student');
        setActivityTitle(res.session?.activityId?.title || 'Activity');
        setTranscript(res.submission?.verifiedTranscript || '');
        setTeacherNote(res.report.teacherNote || '');
        if (res.report.teacherOverride) {
          setOverrideDim(res.report.teacherOverride.dimension);
          setOverrideInd(res.report.teacherOverride.indicator);
          setOverrideReason(res.report.teacherOverride.reason);
        }
        if (audioAvailable && res.session?._id) {
          const blobUrl = await apiFetchBlobUrl(`/api/v1/sessions/${res.session._id}/audio`);
          objectUrlToRevoke = blobUrl;
          setAudioUrl(blobUrl);
        }
      })
      .catch((err) => {
        setError(err instanceof ApiClientError ? err.message : 'Unable to load submission.');
      });
    return () => {
      if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);
    };
  }, [user, params.id]);

  async function submitModerationFlag(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionId || !flagSummary.trim()) return;
    await apiFetch('/api/v1/safety/report', {
      method: 'POST',
      body: JSON.stringify({
        sessionId,
        category: 'teacher_safeguarding_review',
        summary: flagSummary.trim(),
      }),
    });
    setFlagSaved(true);
    setFlagOpen(false);
    setFlagSummary('');
  }

  async function saveCoaching(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg(null);
    const payload: Record<string, unknown> = { teacherNote };
    if (overrideReason.trim().length >= 4) {
      payload.override = {
        dimension: overrideDim,
        indicator: overrideInd,
        reason: overrideReason,
      };
    }
    const res = await apiFetch<{ report: FeedbackReport }>(`/api/v1/teacher/reviews/${params.id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setReport(res.report);
    setSavedMsg('Coaching note & teacher review saved (original AI feedback preserved separately).');
  }

  return (
    <AppShell>
      {error ? (
        <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-sm text-rose-800">
          {error}
        </div>
      ) : !report ? (
        <p className="text-sm text-slate-500">Loading student submission...</p>
      ) : (
        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-indigoStudio-700 uppercase">Teacher Human Oversight</p>
            <h1 className="text-2xl font-bold">
              {studentName} — {activityTitle}
            </h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Left: Transcript & Private Audio Notice */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">Verified Student Transcript</h2>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Private Tenant Storage
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm leading-relaxed text-navy-900">
                {transcript || 'No transcript text recorded.'}
              </div>
              {hasAudio && sessionId && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Private Student Audio Recording</p>
                  {audioUrl ? (
                    <audio controls src={audioUrl} className="w-full" />
                  ) : (
                    <p className="text-xs text-slate-500">Audio clip purged or unavailable under retention policy.</p>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <button
                  type="button"
                  onClick={() => setFlagOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  Escalate / Flag Safety Concern
                </button>
                {flagSaved && (
                  <p className="text-xs font-medium text-emerald-700">
                    Safety concern logged into Platform Moderation Queue.
                  </p>
                )}
                {flagOpen && (
                  <form onSubmit={submitModerationFlag} className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      required
                      placeholder="Describe safeguarding or rubric concern..."
                      value={flagSummary}
                      onChange={(e) => setFlagSummary(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Submit Escalation
                    </button>
                  </form>
                )}
              </div>
            </section>

            {/* Right: AI Breakdown + Teacher Coaching & Override */}
            <section className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-base">Original AI Formative Breakdown</h2>
                <p className="text-xs text-slate-600">
                  <strong>Delivery:</strong> {report.delivery.indicator} — {report.delivery.observation}
                </p>
                <div className="space-y-2">
                  {report.contentDimensions.map((d) => (
                    <div key={d.dimension} className="text-xs rounded-lg bg-slate-50 p-2.5">
                      <strong>{d.dimension} ({d.indicator}):</strong> {d.explanation}
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={saveCoaching} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h2 className="font-bold text-base">Teacher Coaching Note &amp; Rubric Override</h2>
                {report.teacherOverride && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-xs text-indigo-950">
                    Active Override: <strong>{report.teacherOverride.dimension}</strong> →{' '}
                    <strong>{report.teacherOverride.indicator}</strong> ({report.teacherOverride.reason})
                  </div>
                )}
                {savedMsg && (
                  <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    {savedMsg}
                  </p>
                )}
                <div>
                  <label htmlFor="t-note" className="block text-xs font-semibold mb-1">
                    Written Coaching Note for Student
                  </label>
                  <textarea
                    id="t-note"
                    rows={3}
                    value={teacherNote}
                    onChange={(e) => setTeacherNote(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ov-dim" className="block text-xs font-semibold mb-1">
                      Override Dimension (Optional)
                    </label>
                    <select
                      id="ov-dim"
                      value={overrideDim}
                      onChange={(e) => setOverrideDim(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                    >
                      <option value="Structure">Structure</option>
                      <option value="Reasoning">Reasoning</option>
                      <option value="Evidence">Evidence</option>
                      <option value="Rebuttal">Rebuttal</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ov-ind" className="block text-xs font-semibold mb-1">
                      New Indicator
                    </label>
                    <select
                      id="ov-ind"
                      value={overrideInd}
                      onChange={(e) => setOverrideInd(e.target.value as ProficiencyIndicator)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                    >
                      <option value="Emerging">Emerging</option>
                      <option value="Developing">Developing</option>
                      <option value="Proficient">Proficient</option>
                      <option value="Strong">Strong</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="ov-reason" className="block text-xs font-semibold mb-1">
                    Override Explanation (Required if overriding)
                  </label>
                  <input
                    id="ov-reason"
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="e.g. Student gave a clear oral example missed by STT"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-indigoStudio-600 text-white text-sm font-semibold hover:bg-indigoStudio-700"
                >
                  Save Teacher Note &amp; Review
                </button>
              </form>
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Flag,
  Mic,
  Printer,
  RotateCcw,
  Target,
  UserCheck,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch, apiFetchBlobUrl } from '@/lib/api';
import type { FeedbackReport, ProficiencyIndicator } from '@/lib/types';

const BADGE_STYLE: Record<ProficiencyIndicator, string> = {
  Emerging: 'bg-amber-50 text-amber-800 border-amber-200',
  Developing: 'bg-sky-50 text-sky-800 border-sky-200',
  Proficient: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Strong: 'bg-indigoStudio-50 text-indigoStudio-700 border-indigoStudio-200',
  'Not Assessed': 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function FeedbackReportPage() {
  const params = useParams<{ id: string }>();
  const { user, loading } = useAuth();
  const router = useRouter();

  const [report, setReport] = useState<FeedbackReport | null>(null);
  const [activityInfo, setActivityInfo] = useState<{ title?: string; type?: string }>({});
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [flagSubmitted, setFlagSubmitted] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || !params.id) return;
    let urlToRevoke: string | null = null;
    apiFetch<{
      report: FeedbackReport;
      session: { _id: string; activityId?: { title?: string; type?: string } };
      submission?: { privateAudioKey?: string | null };
    }>(`/api/v1/sessions/feedback/${params.id}`)
      .then(async (res) => {
        setReport(res.report);
        setActivityInfo(res.session?.activityId || {});
        if (res.submission?.privateAudioKey && res.session?._id) {
          const blobUrl = await apiFetchBlobUrl(`/api/v1/sessions/${res.session._id}/audio`);
          urlToRevoke = blobUrl;
          setAudioUrl(blobUrl);
        }
      })
      .catch(() => {});
    return () => {
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [user, params.id]);

  async function submitFlag(e: React.FormEvent) {
    e.preventDefault();
    if (!report) return;
    await apiFetch('/api/v1/safety/report', {
      method: 'POST',
      body: JSON.stringify({
        sessionId: report.sessionId,
        category: 'unhelpful_or_inaccurate_feedback',
        summary: flagReason,
      }),
    });
    setFlagSubmitted(true);
    setFlagOpen(false);
  }

  if (!report) {
    return (
      <AppShell>
        <p className="text-sm text-slate-500">Loading formative feedback report...</p>
      </AppShell>
    );
  }

  const retryHref = activityInfo.type === 'ai_debate' ? '/student/debate' : '/student/speaking';

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigoStudio-700">
              Formative Feedback Coach • No Composite Score
            </p>
            <h1 className="text-2xl font-bold">{activityInfo.title || 'Practice Feedback Report'}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold print:hidden"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print Report
            </button>
            <Link
              href={retryHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white text-sm font-semibold print:hidden"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retry Now
            </Link>
          </div>
        </div>

        {/* Section 1: What Worked + One Next Step */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              What Worked
            </h2>
            <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
              {report.whatWorked.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="bg-indigoStudio-50 rounded-2xl border border-indigoStudio-100 p-5 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2 text-indigoStudio-700">
              <Target className="h-5 w-5" aria-hidden="true" />
              One Actionable Next Step
            </h2>
            <p className="text-sm font-medium text-navy-900">{report.oneImprovement}</p>
            <p className="text-xs text-slate-600">{report.practiceSuggestion}</p>
          </div>
        </section>

        {/* Section 2: Delivery Indicators (Strictly Separate) */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Mic className="h-5 w-5 text-indigoStudio-600" aria-hidden="true" />
              Delivery Indicators (Separate from Reasoning)
            </h2>
            <span
              className={`text-xs font-semibold px-3 py-1 rounded-full border ${BADGE_STYLE[report.delivery.indicator]}`}
            >
              {report.delivery.indicator}
            </span>
          </div>

          {report.delivery.status === 'not_assessed' ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm text-slate-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{report.delivery.observation}</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Speaking Pace</p>
                <p className="font-bold text-lg">{report.delivery.paceWpm} WPM</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Filler Words Detected</p>
                <p className="font-bold text-lg">{report.delivery.fillerCount}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Observation</p>
                <p className="text-xs text-slate-700 mt-1">{report.delivery.observation}</p>
              </div>
            </div>
          )}

          {audioUrl && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5 print:hidden">
              <p className="text-xs font-semibold text-slate-600">Play Back Your Private Recording</p>
              <audio controls src={audioUrl} className="w-full" />
            </div>
          )}
        </section>

        {/* Section 3: Reasoning & Content */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <h2 className="font-bold text-base">Reasoning &amp; Content Dimensions</h2>
          <div className="space-y-3">
            {report.contentDimensions.map((dim) => (
              <div key={dim.dimension} className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm">{dim.dimension}</h3>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${BADGE_STYLE[dim.indicator]}`}
                  >
                    {dim.indicator}
                  </span>
                </div>
                <p className="text-sm text-slate-700">{dim.explanation}</p>
                <blockquote className="text-xs italic bg-slate-50 border-l-4 border-indigoStudio-600 px-3 py-2 text-slate-700">
                  &ldquo;{dim.evidenceExcerpt}&rdquo;
                </blockquote>
              </div>
            ))}
          </div>
        </section>

        {/* Teacher Note & Override (Preserved Separately) */}
        {(report.teacherNote || report.teacherOverride) && (
          <section className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5 space-y-2">
            <h2 className="font-bold text-sm text-emerald-900 flex items-center gap-2">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              Teacher Coaching Note &amp; Human Review
            </h2>
            {report.teacherNote && <p className="text-sm text-emerald-950">{report.teacherNote}</p>}
            {report.teacherOverride && (
              <p className="text-xs text-emerald-900">
                Teacher Override on <strong>{report.teacherOverride.dimension}</strong> →{' '}
                <strong>{report.teacherOverride.indicator}</strong>: {report.teacherOverride.reason}
              </p>
            )}
          </section>
        )}

        {/* Version Metadata & Flag Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pt-2 border-t border-slate-200">
          <p>
            Rubric: <code>{report.rubricVersionCode}</code> • Model:{' '}
            <code>{report.modelMeta.providerModel}</code> • Evaluated:{' '}
            {new Date(report.modelMeta.evaluatedAt).toLocaleString()}
          </p>
          <button
            type="button"
            onClick={() => setFlagOpen((v) => !v)}
            className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-rose-700"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Report an Issue
          </button>
        </footer>

        {flagSubmitted && (
          <p className="text-xs font-medium text-emerald-700">
            Thank you—your feedback flag was sent to the quality &amp; safety queue.
          </p>
        )}

        {flagOpen && (
          <form onSubmit={submitFlag} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <label htmlFor="flag-reason" className="block text-xs font-semibold">
              What seemed unhelpful, inaccurate, or confusing?
            </label>
            <textarea
              id="flag-reason"
              rows={2}
              required
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
            >
              Submit Report
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}

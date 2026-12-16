'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Shield, Trash2, TrendingUp } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { apiFetch, ApiClientError } from '@/lib/api';

interface ProgressSession {
  _id: string;
  mode: 'speaking' | 'argument_lab' | 'ai_debate';
  status: string;
  startedAt: string;
  activityId?: { title: string; skillFocus: string };
  feedbackReport?: { _id: string; oneImprovement: string } | null;
}

interface DraftItem {
  _id: string;
  title: string;
  updatedAt: string;
}

export default function StudentProgressPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'speaking' | 'ai_debate'>('all');
  const [sessions, setSessions] = useState<ProgressSession[]>([]);
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [trends, setTrends] = useState<Record<string, { latest: string; count: number }>>({});
  const [recommended, setRecommended] = useState('');
  const [deletionMsg, setDeletionMsg] = useState<string | null>(null);
  const [deletionError, setDeletionError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{
      sessions: ProgressSession[];
      drafts: DraftItem[];
      dimensionTrends: Record<string, { latest: string; count: number }>;
      recommendedNextPractice: string;
    }>('/api/v1/activities/progress')
      .then((res) => {
        setSessions(res.sessions || []);
        setDrafts(res.drafts || []);
        setTrends(res.dimensionTrends || {});
        setRecommended(res.recommendedNextPractice || '');
      })
      .catch(() => {});
  }, [user]);

  async function requestDeletion() {
    setDeleting(true);
    setDeletionError(null);
    try {
      await apiFetch('/api/v1/privacy/deletion-requests', {
        method: 'POST',
        body: JSON.stringify({ reason: 'Student requested account and audio deletion' }),
      });
      setDeletionMsg('Your data deletion request has been logged and queued for your administrator.');
    } catch (err) {
      setDeletionError(err instanceof ApiClientError ? err.message : 'Unable to submit deletion request.');
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  }

  const visibleSessions =
    filter === 'all' ? sessions : sessions.filter((s) => s.mode === filter);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">My Formative Progress</h1>
            <p className="text-sm text-slate-600">
              Private skill history across speaking, argument mapping, and AI debate—no composite grades or leaderboards.
            </p>
          </div>
          <Link
            href="/student/speaking"
            className="px-4 py-2 rounded-xl bg-indigoStudio-600 text-white text-xs font-semibold hover:bg-indigoStudio-700"
          >
            New Practice Session
          </Link>
        </div>

        {/* Per-dimension formative trends */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(trends).length === 0 ? (
            <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-5 text-sm text-slate-600">
              Complete your first Speaking or AI Debate session to see per-dimension formative trends here.
            </div>
          ) : (
            Object.entries(trends).map(([dim, info]) => (
              <div key={dim} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{dim}</span>
                  <TrendingUp className="h-4 w-4 text-indigoStudio-600" aria-hidden="true" />
                </div>
                <p className="font-bold text-base">{info.latest}</p>
                <p className="text-xs text-slate-500">Observed in {info.count} session(s)</p>
              </div>
            ))
          )}
        </section>

        {recommended && (
          <div className="rounded-2xl bg-indigoStudio-50 border border-indigoStudio-100 p-4 text-sm text-navy-900">
            <strong>Recommended Next Practice:</strong> {recommended}
          </div>
        )}

        {/* Session History */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-lg">Session History</h2>
            <div className="flex gap-2">
              {(['all', 'speaking', 'ai_debate'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                    filter === f ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {f.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-4">Activity</th>
                  <th className="py-2 pr-4">Mode</th>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleSessions.map((s) => (
                  <tr key={s._id}>
                    <td className="py-3 pr-4 font-medium">{s.activityId?.title || 'Practice Session'}</td>
                    <td className="py-3 pr-4 capitalize text-xs">{s.mode.replace('_', ' ')}</td>
                    <td className="py-3 pr-4 text-xs text-slate-500">
                      {new Date(s.startedAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 pr-4 text-xs capitalize">{s.status.replace('_', ' ')}</td>
                    <td className="py-3">
                      {s.feedbackReport ? (
                        <Link
                          href={`/student/feedback/${s.feedbackReport._id}`}
                          className="text-xs font-semibold text-indigoStudio-700 hover:underline"
                        >
                          View Report
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Saved Argument Drafts + Privacy Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Saved Argument Lab Drafts
            </h2>
            {drafts.length === 0 ? (
              <p className="text-xs text-slate-500">No drafts saved yet.</p>
            ) : (
              <ul className="space-y-2">
                {drafts.map((d) => (
                  <li key={d._id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs">
                    <span className="font-semibold">{d.title}</span>
                    <Link
                      href={`/student/argument-lab?draftId=${d._id}`}
                      className="text-indigoStudio-700 font-semibold hover:underline"
                    >
                      Open Draft
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Shield className="h-4 w-4 text-indigoStudio-600" aria-hidden="true" />
              Privacy &amp; Data Rights
            </h2>
            <p className="text-xs text-slate-600">
              You or your guardian can request full deletion of your transcripts, drafts, and private audio recordings at any time.
            </p>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Request Data Deletion
            </button>
            {deletionMsg && <p className="text-xs font-medium text-emerald-700">{deletionMsg}</p>}
            {deletionError && <p className="text-xs font-medium text-rose-700">{deletionError}</p>}
          </section>
        </div>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Request Permanent Data Deletion?"
        description="This sends a deletion request to your school and platform administrator to purge your practice sessions, private audio recordings, and argument drafts."
        confirmLabel="Submit Deletion Request"
        tone="danger"
        busy={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={requestDeletion}
      />
    </AppShell>
  );
}

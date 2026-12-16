'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Lightbulb, MessageSquare, Save, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { apiFetch, ApiClientError } from '@/lib/api';
import type { Activity } from '@/lib/types';

interface CoachingResult {
  readinessScore: number;
  summary: string;
  hints: Array<{
    field: 'claim' | 'reason' | 'evidence' | 'counterargument' | 'rebuttal';
    status: 'strong' | 'needs_detail' | 'missing';
    hint: string;
  }>;
  providerModel: string;
}

interface DraftRecord {
  _id: string;
  activityId?: string | { _id: string; title: string } | null;
  title: string;
  claim: string;
  reason: string;
  evidence: string;
  counterargument: string;
  rebuttal: string;
}

const FIELDS: Array<{
  key: 'claim' | 'reason' | 'evidence' | 'counterargument' | 'rebuttal';
  label: string;
  hint: string;
}> = [
  {
    key: 'claim',
    label: '1. Main Claim',
    hint: 'State your clear position in 1–2 sentences (e.g., "Schools should... because...").',
  },
  {
    key: 'reason',
    label: '2. Supporting Reason',
    hint: 'Explain why your claim matters for students, fairness, or learning.',
  },
  {
    key: 'evidence',
    label: '3. Evidence / Concrete Example',
    hint: 'Provide a specific school, community, or real-world example.',
  },
  {
    key: 'counterargument',
    label: '4. Likely Counterargument',
    hint: 'What is the strongest objection someone on the other side would raise?',
  },
  {
    key: 'rebuttal',
    label: '5. Rebuttal',
    hint: 'Explain fairly why your position still holds or outweighs that concern.',
  },
];

function ArgumentLabContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialDraftId = searchParams.get('draftId');
  const initialActivityId = searchParams.get('activityId');

  const [activities, setActivities] = useState<Activity[]>([]);
  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [draftId, setDraftId] = useState<string | null>(initialDraftId);
  const [activityId, setActivityId] = useState<string>(initialActivityId || '');
  const [title, setTitle] = useState('New Argument Case');
  const [form, setForm] = useState({
    claim: '',
    reason: '',
    evidence: '',
    counterargument: '',
    rebuttal: '',
  });
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [coaching, setCoaching] = useState<CoachingResult | null>(null);
  const [coachingLoading, setCoachingLoading] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      apiFetch<{ activities: Activity[] }>('/api/v1/activities'),
      apiFetch<{ drafts: DraftRecord[] }>('/api/v1/arguments'),
    ])
      .then(([actData, draftData]) => {
        setActivities(actData.activities || []);
        setDrafts(draftData.drafts || []);

        const matched =
          (initialDraftId && draftData.drafts.find((d) => d._id === initialDraftId)) ||
          draftData.drafts[0];
        if (matched) {
          setDraftId(matched._id);
          setTitle(matched.title);
          setForm({
            claim: matched.claim,
            reason: matched.reason,
            evidence: matched.evidence,
            counterargument: matched.counterargument,
            rebuttal: matched.rebuttal,
          });
          const actRef =
            typeof matched.activityId === 'object' && matched.activityId
              ? matched.activityId._id
              : (matched.activityId as string) || '';
          setActivityId(actRef);
        } else if (typeof window !== 'undefined') {
          const recovered = window.localStorage.getItem('k12_arg_recovery');
          if (recovered) {
            try {
              const parsed = JSON.parse(recovered);
              setForm((prev) => ({ ...prev, ...parsed }));
            } catch {
              // ignore
            }
          }
        }
      })
      .catch(() => {});
  }, [user, initialDraftId]);

  async function saveDraftNow(nextForm = form, nextTitle = title, nextActId = activityId): Promise<string | null> {
    setSaveState('saving');
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('k12_arg_recovery', JSON.stringify(nextForm));
    }
    try {
      if (draftId) {
        await apiFetch(`/api/v1/arguments/${draftId}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: nextTitle,
            activityId: nextActId || null,
            ...nextForm,
          }),
        });
        setSaveState('saved');
        return draftId;
      } else {
        const res = await apiFetch<{ draft: DraftRecord }>('/api/v1/arguments', {
          method: 'POST',
          body: JSON.stringify({
            title: nextTitle,
            activityId: nextActId || null,
            ...nextForm,
          }),
        });
        setDraftId(res.draft._id);
        setDrafts((prev) => [res.draft, ...prev]);
        setSaveState('saved');
        return res.draft._id;
      }
    } catch (err) {
      if (err instanceof ApiClientError) setSaveState('error');
      return null;
    }
  }

  async function requestCoaching() {
    setCoachingLoading(true);
    try {
      const id = (await saveDraftNow()) || draftId;
      if (!id) return;
      const res = await apiFetch<{ coaching: CoachingResult }>(`/api/v1/arguments/${id}/coach`, {
        method: 'POST',
      });
      setCoaching(res.coaching);
    } finally {
      setCoachingLoading(false);
    }
  }

  async function deleteCurrentDraft() {
    if (!draftId) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/v1/arguments/${draftId}`, { method: 'DELETE' });
      const remaining = drafts.filter((d) => d._id !== draftId);
      setDrafts(remaining);
      setDraftId(null);
      setTitle('New Argument Case');
      setForm({ claim: '', reason: '', evidence: '', counterargument: '', rebuttal: '' });
      setCoaching(null);
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  }

  function updateField(key: keyof typeof form, value: string) {
    const updated = { ...form, [key]: value };
    setForm(updated);
    setSaveState('idle');
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('k12_arg_recovery', JSON.stringify(updated));
    }
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      saveDraftNow(updated, title, activityId);
    }, 1800);
  }

  const readinessWarnings: string[] = [];
  if (!form.claim.trim()) readinessWarnings.push('Missing Main Claim.');
  if (!form.evidence.trim()) readinessWarnings.push('Claim has no Evidence / Example yet.');
  if (!form.rebuttal.trim()) readinessWarnings.push('Missing Rebuttal to the counterargument.');

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">Argument Lab</h1>
              <p className="text-sm text-slate-600">
                Structure your reasoning in five clear building blocks. Auto-saves while you write.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-slate-200">
              {saveState === 'saving' && 'Saving...'}
              {saveState === 'saved' && (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Saved
                </>
              )}
              {saveState === 'idle' && 'Auto-save ready'}
              {saveState === 'error' && 'Saved locally'}
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="draft-title" className="block text-xs font-semibold text-slate-600 mb-1">
                  Draft Title
                </label>
                <input
                  id="draft-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="draft-topic" className="block text-xs font-semibold text-slate-600 mb-1">
                  Linked Topic / Debate Motion (Optional)
                </label>
                <select
                  id="draft-topic"
                  value={activityId}
                  onChange={(e) => setActivityId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">General Argument Practice</option>
                  {activities.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {FIELDS.map((field) => (
            <div key={field.key} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <label htmlFor={`field-${field.key}`} className="block font-bold text-sm text-navy-900">
                {field.label}
              </label>
              <p className="text-xs text-slate-500">{field.hint}</p>
              <textarea
                id={`field-${field.key}`}
                rows={3}
                value={form[field.key]}
                onChange={(e) => updateField(field.key, e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
            </div>
          ))}
        </div>

        {/* Sticky Sidebar: Readiness + Saved Drafts + Reuse in AI Debate */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-bold text-base">Readiness Check</h2>
            {readinessWarnings.length === 0 ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                All 5 building blocks completed! Ready to spar in AI Debate.
              </div>
            ) : (
              <ul className="space-y-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                {readinessWarnings.map((w) => (
                  <li key={w} className="flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {w}
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => saveDraftNow()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Draft Now
              </button>
              <button
                type="button"
                disabled={coachingLoading}
                onClick={requestCoaching}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-sm font-semibold hover:bg-indigo-100 disabled:opacity-50"
              >
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                {coachingLoading ? 'Reviewing Structure...' : 'Get Socratic Coach Check'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = (await saveDraftNow()) || draftId;
                  const target = id
                    ? `/student/debate?draftId=${id}${activityId ? `&activityId=${activityId}` : ''}`
                    : '/student/debate';
                  router.push(target);
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white text-sm font-semibold"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Practise in AI Debate
              </button>
              {draftId && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete Draft
                </button>
              )}
            </div>

            {coaching && (
              <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>Case Readiness</span>
                  <span>{coaching.readinessScore}%</span>
                </div>
                <p className="text-slate-600">{coaching.summary}</p>
                <div className="space-y-1.5">
                  {coaching.hints.map((h) => (
                    <div key={h.field} className="rounded-lg bg-slate-50 p-2">
                      <span className="font-bold capitalize">{h.field}:</span>{' '}
                      <span
                        className={
                          h.status === 'strong'
                            ? 'text-emerald-700 font-semibold'
                            : h.status === 'needs_detail'
                              ? 'text-amber-700 font-semibold'
                              : 'text-rose-700 font-semibold'
                        }
                      >
                        ({h.status.replace('_', ' ')})
                      </span>
                      <p className="text-slate-600 mt-0.5">{h.hint}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">Saved Drafts ({drafts.length})</h2>
              <button
                type="button"
                onClick={() => {
                  setDraftId(null);
                  setTitle('New Argument Case');
                  setForm({ claim: '', reason: '', evidence: '', counterargument: '', rebuttal: '' });
                }}
                className="text-xs font-semibold text-indigoStudio-700"
              >
                + New Draft
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {drafts.map((d) => (
                <button
                  key={d._id}
                  type="button"
                  onClick={() => {
                    setDraftId(d._id);
                    setTitle(d.title);
                    setForm({
                      claim: d.claim,
                      reason: d.reason,
                      evidence: d.evidence,
                      counterargument: d.counterargument,
                      rebuttal: d.rebuttal,
                    });
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs border transition ${
                    draftId === d._id
                      ? 'border-indigoStudio-600 bg-indigoStudio-50 font-semibold'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {d.title}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete Argument Draft?"
        description="Permanently deletes this Argument Lab draft from your account."
        confirmLabel="Delete Draft"
        tone="danger"
        busy={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={deleteCurrentDraft}
      />
    </AppShell>
  );
}

export default function ArgumentLabPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading Argument Lab...</div>}>
      <ArgumentLabContent />
    </Suspense>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch } from '@/lib/api';
import type { GradeBand } from '@/lib/types';

interface PlatformOverview {
  schools: Array<{ _id: string; name: string; countryCode: string; locale: string; status: string }>;
  activities: Array<{
    _id: string;
    title: string;
    type: string;
    gradeBand: GradeBand;
    publishedStatus: string;
  }>;
  moderationEvents: Array<{
    _id: string;
    severityTier: number;
    source: string;
    category: string;
    redactedSummary: string;
    status: string;
  }>;
  rubrics: Array<{ _id: string; versionCode: string; gradeBand: string; status: string }>;
  auditEvents: Array<{ _id: string; action: string; resourceType: string; createdAt: string }>;
  deletionRequests: Array<{ _id: string; targetUserId: string; status: string; reason: string }>;
}

export default function PlatformAdminConsolePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<'moderation' | 'content' | 'schools' | 'rubrics' | 'audit'>('moderation');
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [tierFilter, setTierFilter] = useState<number>(0);

  const [newTitle, setNewTitle] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newType, setNewType] = useState<'speaking' | 'argument_lab' | 'ai_debate'>('ai_debate');
  const [newBand, setNewBand] = useState<GradeBand>('lower_secondary');
  const [schoolName, setSchoolName] = useState('');
  const [countryCode, setCountryCode] = useState('US');
  const [purgeMsg, setPurgeMsg] = useState<string | null>(null);

  async function loadPlatform() {
    const res = await apiFetch<PlatformOverview>('/api/v1/admin/platform/overview');
    setData(res);
  }

  useEffect(() => {
    if (!loading && !user) router.push('/login');
    if (user && user.role === 'platform_admin') loadPlatform().catch(() => {});
  }, [loading, user, router]);

  async function resolveModeration(id: string, status: 'resolved' | 'escalated' | 'dismissed') {
    await apiFetch('/api/v1/admin/moderation', {
      method: 'PATCH',
      body: JSON.stringify({ id, status, resolutionNote: `Marked ${status} by Platform Admin` }),
    });
    await loadPlatform();
  }

  async function createActivity(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/v1/admin/content/activities', {
      method: 'POST',
      body: JSON.stringify({
        type: newType,
        title: newTitle,
        promptText: newPrompt,
        gradeBand: newBand,
        publishedStatus: 'published',
      }),
    });
    setNewTitle('');
    setNewPrompt('');
    await loadPlatform();
  }

  async function executeDeletion(id: string) {
    await apiFetch(`/api/v1/admin/platform/deletions/${id}/execute`, { method: 'POST' });
    await loadPlatform();
  }

  async function createSchool(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/v1/admin/platform/schools', {
      method: 'POST',
      body: JSON.stringify({ name: schoolName, countryCode: countryCode.toUpperCase() }),
    });
    setSchoolName('');
    await loadPlatform();
  }

  async function cloneRubric(id: string) {
    await apiFetch(`/api/v1/admin/rubrics/${id}/clone`, { method: 'POST' });
    await loadPlatform();
  }

  async function publishRubric(id: string) {
    await apiFetch(`/api/v1/admin/rubrics/${id}/publish`, { method: 'PATCH' });
    await loadPlatform();
  }

  async function triggerRetentionPurge() {
    const res = await apiFetch<{ purgedCount: number }>('/api/v1/admin/platform/retention-purge', {
      method: 'POST',
    });
    setPurgeMsg(`Retention purge completed: ${res.purgedCount} expired audio record(s) removed.`);
  }

  if (!data) {
    return (
      <AppShell>
        <p className="text-sm text-slate-500">Loading Platform Admin Console...</p>
      </AppShell>
    );
  }

  const visibleMod =
    tierFilter === 0
      ? data.moderationEvents
      : data.moderationEvents.filter((m) => m.severityTier === tierFilter);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase text-indigoStudio-700 flex items-center gap-1">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Global Platform Operations
            </p>
            <h1 className="text-2xl font-bold">Platform Admin Console</h1>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {(
              [
                ['moderation', 'Moderation Queue'],
                ['content', 'Content Catalogue'],
                ['schools', 'Schools & Deletions'],
                ['rubrics', 'Rubric Versions'],
                ['audit', 'System Audit Logs'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                  tab === k ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'moderation' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-base flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-rose-600" aria-hidden="true" />
                Tier 1–4 Safety &amp; Quality Moderation Queue
              </h2>
              <div className="flex gap-1.5">
                {[0, 1, 2, 3, 4].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTierFilter(t)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      tierFilter === t ? 'bg-indigoStudio-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {t === 0 ? 'All' : `Tier ${t}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {visibleMod.map((ev) => (
                <div key={ev._id} className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-800">
                        Tier {ev.severityTier}
                      </span>
                      <span className="font-semibold text-slate-700">{ev.category}</span>
                      <span className="text-slate-400">• {ev.status}</span>
                    </div>
                    <p className="text-sm text-navy-900">{ev.redactedSummary}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => resolveModeration(ev._id, 'resolved')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveModeration(ev._id, 'escalated')}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                    >
                      Escalate
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveModeration(ev._id, 'dismissed')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === 'content' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={createActivity} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-bold text-base">Publish New Prompt / Motion</h2>
              <input
                type="text"
                required
                placeholder="Title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                required
                placeholder="Prompt or debate motion..."
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as 'speaking' | 'argument_lab' | 'ai_debate')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="speaking">Speaking Arena</option>
                <option value="argument_lab">Argument Lab</option>
                <option value="ai_debate">AI Debate</option>
              </select>
              <select
                value={newBand}
                onChange={(e) => setNewBand(e.target.value as GradeBand)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="upper_primary">Upper Primary</option>
                <option value="lower_secondary">Lower Secondary</option>
                <option value="upper_secondary">Upper Secondary</option>
              </select>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-indigoStudio-600 text-white text-xs font-semibold">
                Publish to Global Catalogue
              </button>
            </form>

            <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-bold text-base">Approved Topic Catalogue ({data.activities.length})</h2>
              <div className="space-y-2">
                {data.activities.map((a) => (
                  <div key={a._id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold">{a.title}</p>
                      <p className="text-slate-500 capitalize">
                        {a.type.replace('_', ' ')} • {a.gradeBand.replace('_', ' ')}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold capitalize">
                      {a.publishedStatus}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'schools' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="font-bold text-base">School Tenants ({data.schools.length})</h2>
              <form onSubmit={createSchool} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  required
                  placeholder="New School Name"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  required
                  maxLength={2}
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-14 rounded-xl border border-slate-300 px-2 py-1.5 text-xs uppercase text-center"
                />
                <button type="submit" className="px-3 py-1.5 rounded-xl bg-indigoStudio-600 text-white text-xs font-semibold">
                  + Provision School
                </button>
              </form>
              <div className="space-y-2">
                {data.schools.map((s) => (
                  <div key={s._id} className="rounded-xl border border-slate-200 p-3 text-xs flex justify-between">
                    <span className="font-semibold">{s.name} ({s.countryCode})</span>
                    <span className="capitalize text-indigoStudio-700 font-semibold">{s.status}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-base">Privacy Deletions &amp; Retention</h2>
                <button
                  type="button"
                  onClick={triggerRetentionPurge}
                  className="px-3 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-semibold"
                >
                  Run Retention Purge
                </button>
              </div>
              {purgeMsg && <p className="text-xs font-medium text-emerald-700">{purgeMsg}</p>}
              {data.deletionRequests.length === 0 ? (
                <p className="text-xs text-slate-500">No open deletion requests.</p>
              ) : (
                data.deletionRequests.map((dr) => (
                  <div key={dr._id} className="rounded-xl border border-slate-200 p-3 text-xs flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{dr.reason}</p>
                      <p className="text-slate-500">Status: {dr.status}</p>
                    </div>
                    {dr.status === 'queued' && (
                      <button
                        type="button"
                        onClick={() => executeDeletion(dr._id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                      >
                        Execute Purge
                      </button>
                    )}
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {tab === 'rubrics' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <h2 className="font-bold text-base">Immutable Versioned Rubrics</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {data.rubrics.map((r) => (
                <div key={r._id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-2.5">
                  <div>
                    <p className="font-bold text-sm">{r.versionCode}</p>
                    <p className="capitalize text-slate-600">{r.gradeBand.replace('_', ' ')}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold capitalize">
                      {r.status}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => cloneRubric(r._id)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50"
                      >
                        Clone Draft
                      </button>
                      {r.status === 'draft' && (
                        <button
                          type="button"
                          onClick={() => publishRubric(r._id)}
                          className="px-2.5 py-1 rounded-lg bg-indigoStudio-600 text-white font-semibold"
                        >
                          Publish
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === 'audit' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base">Global System Audit Trail</h2>
              <a
                href="/api/v1/admin/platform/audit-export"
                className="px-3.5 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
              >
                Export CSV
              </a>
            </div>
            <div className="space-y-2">
              {data.auditEvents.map((ev) => (
                <div key={ev._id} className="flex items-center justify-between text-xs border border-slate-100 rounded-xl p-3 bg-slate-50">
                  <span>
                    <strong className="font-mono">{ev.action}</strong> • {ev.resourceType}
                  </span>
                  <span className="text-slate-500">{new Date(ev.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}

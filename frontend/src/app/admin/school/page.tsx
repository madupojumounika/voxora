'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch } from '@/lib/api';

interface SchoolOverview {
  school: {
    _id: string;
    name: string;
    locale: string;
    timezone: string;
    audioRetentionDays: number;
    gradeLabelMap: Record<string, string>;
  };
  users: Array<{ _id: string; displayName: string; email: string; role: string; status: string }>;
  quota: {
    maxDailySessionsPerStudent: number;
    maxMonthlyAudioMinutes: number;
    usedMonthlyAudioMinutes: number;
    maxMonthlyLlmTokens: number;
    usedMonthlyLlmTokens: number;
  } | null;
  auditEvents: Array<{ _id: string; action: string; resourceType: string; createdAt: string }>;
  safetyAlerts: Array<{ _id: string; severityTier: number; category: string; redactedSummary: string }>;
  activities: Array<{ _id: string; title: string; gradeBand: string; hiddenBySchoolIds: string[] }>;
  totalSessions: number;
}

export default function SchoolAdminConsolePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<'general' | 'staff' | 'quotas' | 'audit'>('general');
  const [data, setData] = useState<SchoolOverview | null>(null);
  const [retention, setRetention] = useState(30);
  const [locale, setLocale] = useState('en-US');
  const [saved, setSaved] = useState(false);

  async function loadOverview() {
    const res = await apiFetch<SchoolOverview>('/api/v1/admin/school/overview');
    setData(res);
    if (res.school) {
      setRetention(res.school.audioRetentionDays);
      setLocale(res.school.locale);
    }
  }

  useEffect(() => {
    if (!loading && !user) router.push('/login');
    if (user && user.role === 'school_admin') loadOverview().catch(() => {});
  }, [loading, user, router]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/v1/admin/school/settings', {
      method: 'PATCH',
      body: JSON.stringify({ audioRetentionDays: retention, locale }),
    });
    setSaved(true);
    await loadOverview();
  }

  async function toggleUserStatus(userId: string, current: string) {
    await apiFetch(`/api/v1/admin/school/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: current === 'active' ? 'suspended' : 'active',
        reason: 'School Admin roster management',
      }),
    });
    await loadOverview();
  }

  async function toggleActivityVisibility(activityId: string) {
    await apiFetch(`/api/v1/admin/school/activities/${activityId}/visibility`, { method: 'PATCH' });
    await loadOverview();
  }

  if (!data) {
    return (
      <AppShell>
        <p className="text-sm text-slate-500">Loading School Admin Console...</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase text-indigoStudio-700 flex items-center gap-1">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Tenant-Scoped Governance
            </p>
            <h1 className="text-2xl font-bold">{data.school?.name || 'School Console'}</h1>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {(
              [
                ['general', 'General, Retention & Topics'],
                ['staff', 'Staff & Students'],
                ['quotas', 'Usage Quotas & Alerts'],
                ['audit', 'School Audit Log'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                  tab === key ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'general' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={saveSettings} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="font-bold text-base">Locale &amp; Audio Retention Policy (1–90 Days)</h2>
              {saved && <p className="text-xs font-semibold text-emerald-700">Settings saved and audited.</p>}
              <div>
                <label htmlFor="s-locale" className="block text-xs font-semibold mb-1">
                  School Locale
                </label>
                <input
                  id="s-locale"
                  type="text"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-ret" className="block text-xs font-semibold mb-1">
                  Private Audio Retention Days ({retention} days)
                </label>
                <input
                  id="s-ret"
                  type="range"
                  min={1}
                  max={90}
                  value={retention}
                  onChange={(e) => setRetention(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigoStudio-600 text-white text-xs font-semibold">
                Save Policy
              </button>
            </form>

            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h2 className="font-bold text-base">School Topic Visibility</h2>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {data.activities.map((act) => {
                  const hidden = act.hiddenBySchoolIds?.includes(data.school._id);
                  return (
                    <div key={act._id} className="flex items-center justify-between text-xs border border-slate-200 rounded-xl p-3">
                      <div>
                        <p className="font-semibold">{act.title}</p>
                        <p className="text-slate-500 capitalize">{act.gradeBand.replace('_', ' ')}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleActivityVisibility(act._id)}
                        className={`px-3 py-1 rounded-lg font-semibold ${
                          hidden ? 'bg-slate-200 text-slate-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {hidden ? 'Hidden' : 'Visible'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {tab === 'staff' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-bold text-base">School Staff &amp; Students</h2>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-slate-500">
                  <th className="py-2">Name</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.users.map((u) => (
                  <tr key={u._id}>
                    <td className="py-2.5 font-medium">{u.displayName}</td>
                    <td className="py-2.5 text-xs capitalize">{u.role.replace('_', ' ')}</td>
                    <td className="py-2.5 text-xs capitalize">{u.status}</td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(u._id, u.status)}
                        className="text-xs font-semibold text-indigoStudio-700 hover:underline"
                      >
                        {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {tab === 'quotas' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Daily Cap / Student</p>
              <p className="text-2xl font-bold mt-1">{data.quota?.maxDailySessionsPerStudent ?? 10} sessions</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Monthly Audio Minutes</p>
              <p className="text-2xl font-bold mt-1">
                {data.quota?.usedMonthlyAudioMinutes ?? 0} / {data.quota?.maxMonthlyAudioMinutes ?? 3000}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">Total School Sessions</p>
              <p className="text-2xl font-bold mt-1">{data.totalSessions}</p>
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base">Immutable School Audit Log (PII-Redacted)</h2>
              <a
                href="/api/v1/admin/school/audit-export"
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

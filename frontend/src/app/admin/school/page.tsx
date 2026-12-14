'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  BookOpen,
  Download,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { AdminSidebarLayout } from '@/components/admin/AdminSidebarLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { apiDownloadCsv, apiFetch, ApiClientError } from '@/lib/api';
import { GRADE_BAND_LABELS, type GradeBand } from '@/lib/types';

interface SchoolOverview {
  school: {
    _id: string;
    name: string;
    locale: string;
    timezone: string;
    audioRetentionDays: number;
    enabledDebateFormats: string[];
    gradeLabelMap: Record<string, GradeBand>;
    status?: string;
  };
  users: Array<{
    _id: string;
    displayName: string;
    email: string;
    role: 'student' | 'teacher' | 'school_admin';
    gradeBand?: GradeBand;
    consentStatus: string;
    status: 'active' | 'suspended';
  }>;
  classrooms: Array<{
    _id: string;
    name: string;
    gradeBand: GradeBand;
    inviteCodeHint: string;
    inviteExpiresAt: string;
    teacherId?: { displayName: string; email: string };
  }>;
  quota: {
    maxDailySessionsPerStudent: number;
    maxDailyAudioMinutesPerStudent?: number;
    maxDailyLlmTokensPerStudent?: number;
    maxMonthlyAudioMinutes: number;
    usedMonthlyAudioMinutes: number;
    maxMonthlyLlmTokens: number;
    usedMonthlyLlmTokens: number;
  } | null;
  auditEvents: Array<{
    _id: string;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    createdAt: string;
  }>;
  safetyAlerts: Array<{
    _id: string;
    severityTier: number;
    category: string;
    redactedSummary: string;
    status: string;
    createdAt: string;
  }>;
  activities: Array<{
    _id: string;
    title: string;
    type: string;
    gradeBand: string;
    skillFocus?: string;
    hiddenBySchoolIds: string[];
  }>;
  deletionRequests: Array<{ _id: string; targetUserId: string; status: string; reason: string; createdAt: string }>;
  totalSessions: number;
  activeLearners: number;
}

const DEBATE_FORMATS = [
  { id: '2_turn_starter', label: '2-Turn Starter (Upper Primary)' },
  { id: '3_turn_structured', label: '3-Turn Structured (Opening, Rebuttal, Closing)' },
  { id: '4_turn_clash', label: '4-Turn Formal Clash (Upper Secondary)' },
];

const PAGE_SIZE = 10;

export default function SchoolAdminConsolePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<'general' | 'grades' | 'staff' | 'content' | 'quotas' | 'audit'>('general');
  const [data, setData] = useState<SchoolOverview | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Confirm modal state
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'danger' | 'primary';
    action: (() => Promise<void>) | null;
  }>({ open: false, title: '', description: '', confirmLabel: 'Confirm', tone: 'danger', action: null });

  // General & Retention
  const [schoolName, setSchoolName] = useState('');
  const [locale, setLocale] = useState('en-US');
  const [timezone, setTimezone] = useState('UTC');
  const [retention, setRetention] = useState(30);
  const [formats, setFormats] = useState<string[]>(['3_turn_structured']);

  // Grade Map
  const [gradeMap, setGradeMap] = useState<Record<string, GradeBand>>({});
  const [newGradeLabel, setNewGradeLabel] = useState('');
  const [newGradeBand, setNewGradeBand] = useState<GradeBand>('lower_secondary');

  // Staff Invite & Filters
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'teacher' | 'student'>('teacher');
  const [inviteBand, setInviteBand] = useState<GradeBand>('lower_secondary');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userSort, setUserSort] = useState<'name' | 'role'>('name');
  const [userPage, setUserPage] = useState(1);

  // Content Visibility Filter
  const [contentSearch, setContentSearch] = useState('');
  const [contentBandFilter, setContentBandFilter] = useState('all');

  // Deletion & Audit Filters
  const [delTargetId, setDelTargetId] = useState('');
  const [delReason, setDelReason] = useState('Guardian privacy deletion request');
  const [auditActionFilter, setAuditActionFilter] = useState('');
  const [auditTypeFilter, setAuditTypeFilter] = useState('');
  const [auditDateFrom, setAuditDateFrom] = useState('');
  const [auditDateTo, setAuditDateTo] = useState('');
  const [auditSort, setAuditSort] = useState<'newest' | 'oldest'>('newest');
  const [auditPage, setAuditPage] = useState(1);

  async function loadOverview() {
    setLoadingData(true);
    try {
      const raw = await apiFetch<Partial<SchoolOverview>>('/api/v1/admin/school/overview');
      const normalized: SchoolOverview = {
        school: raw.school!,
        users: Array.isArray(raw.users) ? raw.users : [],
        classrooms: Array.isArray(raw.classrooms) ? raw.classrooms : [],
        quota: raw.quota ?? null,
        auditEvents: Array.isArray(raw.auditEvents) ? raw.auditEvents : [],
        safetyAlerts: Array.isArray(raw.safetyAlerts) ? raw.safetyAlerts : [],
        activities: Array.isArray(raw.activities) ? raw.activities : [],
        deletionRequests: Array.isArray(raw.deletionRequests) ? raw.deletionRequests : [],
        totalSessions: raw.totalSessions ?? 0,
        activeLearners: raw.activeLearners ?? 0,
      };
      setData(normalized);
      if (normalized.school) {
        setSchoolName(normalized.school.name || '');
        setLocale(normalized.school.locale || 'en-US');
        setTimezone(normalized.school.timezone || 'UTC');
        setRetention(normalized.school.audioRetentionDays ?? 30);
        setFormats(normalized.school.enabledDebateFormats || ['3_turn_structured']);
        setGradeMap(normalized.school.gradeLabelMap || {});
      }
      const students = normalized.users.filter((u) => u.role === 'student');
      if (students[0] && !delTargetId) setDelTargetId(students[0]._id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load School Admin console.');
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    if (!loading && !user) router.push('/login');
    if (user && user.role === 'school_admin') loadOverview().catch(() => {});
    if (user && user.role !== 'school_admin') setLoadingData(false);
  }, [loading, user, router]);

  async function runConfirmed(action: (() => Promise<void>) | null) {
    if (!action) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Operation failed.');
    } finally {
      setBusy(false);
      setConfirmState((prev) => ({ ...prev, open: false, action: null }));
    }
  }

  async function saveGeneralSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/v1/admin/school/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          name: schoolName.trim(),
          locale: locale.trim(),
          timezone: timezone.trim(),
          audioRetentionDays: retention,
          enabledDebateFormats: formats.length > 0 ? formats : ['3_turn_structured'],
        }),
      });
      setNotice('School profile, retention policy, and debate formats saved.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save settings.');
    } finally {
      setBusy(false);
    }
  }

  async function saveGradeMap(nextMap: Record<string, GradeBand>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/v1/admin/school/settings', {
        method: 'PATCH',
        body: JSON.stringify({ gradeLabelMap: nextMap }),
      });
      setNotice('Local grade label mapping updated.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update grade map.');
    } finally {
      setBusy(false);
    }
  }

  async function inviteUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/v1/admin/school/users/invite', {
        method: 'POST',
        body: JSON.stringify({
          displayName: inviteName.trim(),
          email: inviteEmail.trim(),
          role: inviteRole,
          gradeBand: inviteBand,
        }),
      });
      setInviteName('');
      setInviteEmail('');
      setNotice(`Invited ${inviteRole} (${inviteEmail}) to your school.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to invite user.');
    } finally {
      setBusy(false);
    }
  }

  async function changeUserRole(userId: string, nextRole: 'student' | 'teacher') {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/v1/admin/school/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole, reason: 'School Admin role update' }),
      });
      setNotice('User role updated.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to change role.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActivityVisibility(activityId: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ hidden: boolean }>(`/api/v1/admin/school/activities/${activityId}/visibility`, {
        method: 'PATCH',
      });
      setNotice(res.hidden ? 'Topic disabled for this school.' : 'Topic enabled for this school.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not update topic visibility.');
    } finally {
      setBusy(false);
    }
  }

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    return data.users
      .filter((u) => {
        const matchQ =
          !userSearch ||
          u.displayName.toLowerCase().includes(userSearch.toLowerCase()) ||
          u.email.toLowerCase().includes(userSearch.toLowerCase());
        const matchRole = userRoleFilter === 'all' || u.role === userRoleFilter;
        return matchQ && matchRole;
      })
      .sort((a, b) =>
        userSort === 'name' ? a.displayName.localeCompare(b.displayName) : a.role.localeCompare(b.role)
      );
  }, [data, userSearch, userRoleFilter, userSort]);

  const totalUserPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const pagedUsers = filteredUsers.slice((userPage - 1) * PAGE_SIZE, userPage * PAGE_SIZE);

  const filteredActivities = useMemo(() => {
    if (!data) return [];
    return data.activities.filter((a) => {
      const matchQ = !contentSearch || a.title.toLowerCase().includes(contentSearch.toLowerCase());
      const matchB = contentBandFilter === 'all' || a.gradeBand === contentBandFilter;
      return matchQ && matchB;
    });
  }, [data, contentSearch, contentBandFilter]);

  const filteredAudit = useMemo(() => {
    if (!data) return [];
    const list = data.auditEvents.filter((ev) => {
      const matchAction =
        !auditActionFilter || ev.action.toLowerCase().includes(auditActionFilter.toLowerCase());
      const matchType = !auditTypeFilter || ev.resourceType === auditTypeFilter;
      const created = new Date(ev.createdAt).getTime();
      const matchFrom = !auditDateFrom || created >= new Date(auditDateFrom).getTime();
      const matchTo =
        !auditDateTo || created <= new Date(`${auditDateTo}T23:59:59.999Z`).getTime();
      return matchAction && matchType && matchFrom && matchTo;
    });
    return auditSort === 'newest' ? list : [...list].reverse();
  }, [data, auditActionFilter, auditTypeFilter, auditDateFrom, auditDateTo, auditSort]);

  const totalAuditPages = Math.max(1, Math.ceil(filteredAudit.length / PAGE_SIZE));
  const pagedAudit = filteredAudit.slice((auditPage - 1) * PAGE_SIZE, auditPage * PAGE_SIZE);

  if (loading || loadingData) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading School Admin Console...
        </div>
      </AppShell>
    );
  }

  if (user && user.role !== 'school_admin') {
    return (
      <AppShell>
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          Access restricted to School Administrators. Your current role ({user.role.replace('_', ' ')}) does not permit tenant administration.
        </div>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell>
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          {error || 'Unable to load school governance workspace.'}
        </div>
      </AppShell>
    );
  }

  const audioPct = data.quota
    ? Math.min(100, Math.round((data.quota.usedMonthlyAudioMinutes / Math.max(data.quota.maxMonthlyAudioMinutes, 1)) * 100))
    : 0;
  const tokenPct = data.quota
    ? Math.min(100, Math.round((data.quota.usedMonthlyLlmTokens / Math.max(data.quota.maxMonthlyLlmTokens, 1)) * 100))
    : 0;
  const quotaWarning = audioPct >= 80 || tokenPct >= 80;
  const openSafetyAlerts = data.safetyAlerts.filter((a) => a.status === 'open' || a.status === 'escalated').length;

  return (
    <AppShell>
      <AdminSidebarLayout
        badgeText="School Admin Console"
        title={data.school?.name || 'School Governance'}
        subtitle={`Tenant-scoped settings, staff & learner roster, grade mapping, quotas, and PII-redacted audit logs (${data.school?.locale || 'en-US'} · ${data.school?.timezone || 'UTC'}).`}
        activeTab={tab}
        onSelectTab={(id) => setTab(id as typeof tab)}
        errorMsg={error}
        statusMsg={notice}
        onDismissAlerts={() => {
          setError(null);
          setNotice(null);
        }}
        navItems={[
          { id: 'general', label: 'General & Retention', description: 'Locale, timezone & audio purge' },
          { id: 'grades', label: 'Grade Label Mapping', description: 'Local years to grade bands' },
          { id: 'staff', label: 'Staff & Students', description: 'Roster, roles & class codes', badge: data.users.length },
          { id: 'content', label: 'Content Visibility', description: 'Enable/disable catalogue topics', badge: data.activities.length },
          { id: 'quotas', label: 'Quotas & Safety', description: 'Limits, alerts & deletions', badge: openSafetyAlerts || undefined },
          { id: 'audit', label: 'School Audit Log', description: 'Filter & CSV export' },
        ]}
        kpis={[
          { label: 'Active Learners (30d)', value: data.activeLearners ?? 0, hint: `${data.totalSessions} total sessions` },
          { label: 'Users & Classes', value: `${data.users.length} / ${data.classrooms.length}`, hint: 'School-scoped directory' },
          {
            label: 'Monthly Quota Usage',
            value: `${Math.max(audioPct, tokenPct)}%`,
            hint: `${data.quota?.usedMonthlyAudioMinutes ?? 0}/${data.quota?.maxMonthlyAudioMinutes ?? 3000} audio mins`,
            tone: Math.max(audioPct, tokenPct) >= 100 ? 'danger' : quotaWarning ? 'warning' : 'success',
          },
          {
            label: 'Safety Alerts (Tier 3-4)',
            value: data.safetyAlerts.length,
            hint: openSafetyAlerts > 0 ? `${openSafetyAlerts} requiring review` : 'No active high-tier alerts',
            tone: openSafetyAlerts > 0 ? 'danger' : 'default',
          },
        ]}
      >
        {/* GENERAL & RETENTION */}
        {tab === 'general' && (
          <form onSubmit={saveGeneralSettings} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">General, Locale &amp; Audio Retention Policy</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="school-name">
                  School Name
                </label>
                <input
                  id="school-name"
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="school-locale">
                  Default Locale
                </label>
                <input
                  id="school-locale"
                  type="text"
                  required
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="school-tz">
                  School Timezone
                </label>
                <input
                  id="school-tz"
                  type="text"
                  required
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="school-ret">
                  Audio Retention Window (1–90 days)
                </label>
                <input
                  id="school-ret"
                  type="number"
                  min={1}
                  max={90}
                  value={retention}
                  onChange={(e) => setRetention(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Private raw audio files older than {retention} days are eligible for automated purge.
                </p>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-700">Approved Classroom Debate Formats</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {DEBATE_FORMATS.map((fmt) => {
                  const checked = formats.includes(fmt.id);
                  return (
                    <label
                      key={fmt.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
                        checked ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setFormats((prev) =>
                            checked ? prev.filter((item) => item !== fmt.id) : [...prev, fmt.id]
                          )
                        }
                      />
                      {fmt.label}
                    </label>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Save School Policy'}
            </button>
          </form>
        )}

        {/* GRADE LABEL MAPPING */}
        {tab === 'grades' && (
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Grade Label Mapping</h2>
              <p className="text-xs text-slate-500">
                Map local grade labels (e.g. Year 7, Form 2, Sec 1) to platform proficiency grade bands.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(gradeMap).map(([label, band]) => (
                <div key={label} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs">
                  <div>
                    <span className="font-bold text-slate-900">{label}</span>
                    <span className="block text-slate-500">{GRADE_BAND_LABELS[band]}</span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const next = { ...gradeMap };
                      delete next[label];
                      setGradeMap(next);
                      saveGradeMap(next);
                    }}
                    className="rounded-lg px-2 py-1 font-semibold text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="new-grade-label">
                  Local Grade Label
                </label>
                <input
                  id="new-grade-label"
                  type="text"
                  placeholder="e.g. Year 8"
                  value={newGradeLabel}
                  onChange={(e) => setNewGradeLabel(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="new-grade-band">
                  Platform Band
                </label>
                <select
                  id="new-grade-band"
                  value={newGradeBand}
                  onChange={(e) => setNewGradeBand(e.target.value as GradeBand)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <option value="upper_primary">Upper Primary (Ages 10–11)</option>
                  <option value="lower_secondary">Lower Secondary (Ages 11–14)</option>
                  <option value="upper_secondary">Upper Secondary (Ages 14–18)</option>
                </select>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!newGradeLabel.trim()) return;
                  const next = { ...gradeMap, [newGradeLabel.trim()]: newGradeBand };
                  setGradeMap(next);
                  setNewGradeLabel('');
                  saveGradeMap(next);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add &amp; Save
              </button>
            </div>
          </section>
        )}

        {/* STAFF & STUDENTS */}
        {tab === 'staff' && (
          <div className="space-y-6">
            <form onSubmit={inviteUser} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <UserPlus className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Invite Staff or Student
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <input
                  type="text"
                  required
                  placeholder="Display Name"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                />
                <input
                  type="email"
                  required
                  placeholder="School Email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                />
                <select
                  aria-label="Invite Role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'teacher' | 'student')}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <option value="teacher">Teacher</option>
                  <option value="student">Student</option>
                </select>
                <select
                  aria-label="Invite Grade Band"
                  value={inviteBand}
                  onChange={(e) => setInviteBand(e.target.value as GradeBand)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <option value="upper_primary">Upper Primary</option>
                  <option value="lower_secondary">Lower Secondary</option>
                  <option value="upper_secondary">Upper Secondary</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Send School Invite
              </button>
            </form>

            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  School Directory ({filteredUsers.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="search"
                    placeholder="Search name or email..."
                    value={userSearch}
                    onChange={(e) => {
                      setUserSearch(e.target.value);
                      setUserPage(1);
                    }}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  />
                  <select
                    aria-label="Filter by role"
                    value={userRoleFilter}
                    onChange={(e) => {
                      setUserRoleFilter(e.target.value);
                      setUserPage(1);
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="all">All Roles</option>
                    <option value="student">Students</option>
                    <option value="teacher">Teachers</option>
                    <option value="school_admin">School Admins</option>
                  </select>
                  <select
                    aria-label="Sort users"
                    value={userSort}
                    onChange={(e) => setUserSort(e.target.value as 'name' | 'role')}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="name">Sort: Name</option>
                    <option value="role">Sort: Role</option>
                  </select>
                </div>
              </div>

              {pagedUsers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No school users match the current filter.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b text-xs text-slate-500">
                        <th className="py-2 pr-3">Name</th>
                        <th className="py-2 pr-3">Role</th>
                        <th className="py-2 pr-3">Consent</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {pagedUsers.map((u) => (
                        <tr key={u._id}>
                          <td className="py-2.5 pr-3 font-medium text-slate-900">
                            {u.displayName}
                            <span className="block text-[11px] text-slate-400">{u.email}</span>
                          </td>
                          <td className="py-2.5 pr-3 text-xs">
                            {u.role === 'school_admin' ? (
                              <span className="font-semibold">School Admin</span>
                            ) : (
                              <select
                                aria-label={`Role for ${u.displayName}`}
                                value={u.role}
                                onChange={(e) => changeUserRole(u._id, e.target.value as 'student' | 'teacher')}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                              >
                                <option value="student">Student</option>
                                <option value="teacher">Teacher</option>
                              </select>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-xs capitalize">{u.consentStatus}</td>
                          <td className="py-2.5 pr-3 text-xs capitalize">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                u.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="py-2.5">
                            {u.role !== 'school_admin' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    open: true,
                                    title: u.status === 'active' ? 'Suspend User Account?' : 'Reactivate User Account?',
                                    description:
                                      u.status === 'active'
                                        ? `Suspending ${u.displayName} will immediately revoke active sessions and prevent login.`
                                        : `Reactivating ${u.displayName} restores school workspace access.`,
                                    confirmLabel: u.status === 'active' ? 'Suspend Account' : 'Reactivate Account',
                                    tone: u.status === 'active' ? 'danger' : 'primary',
                                    action: async () => {
                                      await apiFetch(`/api/v1/admin/school/users/${u._id}/status`, {
                                        method: 'PATCH',
                                        body: JSON.stringify({
                                          status: u.status === 'active' ? 'suspended' : 'active',
                                          reason: 'School Admin roster action',
                                        }),
                                      });
                                      setNotice(`${u.displayName} status updated.`);
                                      await loadOverview();
                                    },
                                  })
                                }
                                className="rounded-lg px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                              >
                                {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {totalUserPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                  <span>
                    Page {userPage} of {totalUserPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={userPage <= 1}
                      onClick={() => setUserPage((p) => p - 1)}
                      className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={userPage >= totalUserPages}
                      onClick={() => setUserPage((p) => p + 1)}
                      className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <KeyRound className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                School Classrooms &amp; Invite Code Rotation
              </h2>
              {data.classrooms.length === 0 ? (
                <p className="text-xs text-slate-500">No active classrooms found in your school.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {data.classrooms.map((cls) => (
                    <div
                      key={cls._id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{cls.name}</p>
                        <p className="text-slate-500">
                          Instructor: {cls.teacherId?.displayName || 'Teacher'} • Code:{' '}
                          <code className="rounded bg-slate-100 px-1.5 py-0.5">{cls.inviteCodeHint}</code>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: 'Rotate Classroom Invite Code?',
                            description: `Rotating the invite code for ${cls.name} invalidates the current code immediately.`,
                            confirmLabel: 'Reset Code',
                            tone: 'primary',
                            action: async () => {
                              const res = await apiFetch<{ inviteCode: string }>(
                                `/api/v1/admin/school/classes/${cls._id}/rotate-code`,
                                { method: 'POST' }
                              );
                              setNotice(`New invite code for ${cls.name}: ${res.inviteCode}`);
                              await loadOverview();
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset Code
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* CONTENT VISIBILITY */}
        {tab === 'content' && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <BookOpen className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  Global Catalogue Visibility for {data.school?.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Enable or restrict approved global speaking prompts and debate motions for your school.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="search"
                  placeholder="Search topics..."
                  value={contentSearch}
                  onChange={(e) => setContentSearch(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
                <select
                  aria-label="Filter content grade band"
                  value={contentBandFilter}
                  onChange={(e) => setContentBandFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All Bands</option>
                  <option value="upper_primary">Upper Primary</option>
                  <option value="lower_secondary">Lower Secondary</option>
                  <option value="upper_secondary">Upper Secondary</option>
                </select>
              </div>
            </div>

            {filteredActivities.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No approved global activities match your filters.
              </p>
            ) : (
              <div className="space-y-2">
                {filteredActivities.map((act) => {
                  const isHidden = act.hiddenBySchoolIds?.includes(data.school._id);
                  return (
                    <div
                      key={act._id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{act.title}</p>
                        <p className="text-slate-500 capitalize">
                          {act.type.replace('_', ' ')} • {act.gradeBand.replace('_', ' ')}
                          {act.skillFocus ? ` • ${act.skillFocus}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleActivityVisibility(act._id)}
                        className={`rounded-lg px-3 py-1.5 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                          isHidden
                            ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {isHidden ? 'Hidden — Click to Enable' : 'Enabled for School'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* QUOTAS, SAFETY ALERTS & DATA DELETION */}
        {tab === 'quotas' && (
          <div className="space-y-6">
            {quotaWarning && (
              <div
                role="alert"
                className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  <strong>Quota Threshold Alert:</strong> School monthly audio or LLM token usage has reached{' '}
                  {Math.max(audioPct, tokenPct)}% of allocated capacity.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Daily Cap / Student</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {data.quota?.maxDailySessionsPerStudent ?? 10} sessions
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Active Learners (30d): {data.activeLearners} • Sessions: {data.totalSessions}
                </p>
              </div>
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Monthly Audio Minutes</span>
                  <span className="font-bold">{audioPct}%</span>
                </div>
                <p className="text-lg font-bold text-slate-900">
                  {data.quota?.usedMonthlyAudioMinutes ?? 0} / {data.quota?.maxMonthlyAudioMinutes ?? 3000}
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full bg-indigo-600" style={{ width: `${audioPct}%` }} />
                </div>
              </div>
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Monthly LLM Tokens</span>
                  <span className="font-bold">{tokenPct}%</span>
                </div>
                <p className="text-lg font-bold text-slate-900">
                  {(data.quota?.usedMonthlyLlmTokens ?? 0).toLocaleString()} /{' '}
                  {(data.quota?.maxMonthlyLlmTokens ?? 10000000).toLocaleString()}
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full bg-emerald-600" style={{ width: `${tokenPct}%` }} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <ShieldAlert className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  School Tier 3–4 Safety Alerts
                </h2>
                {data.safetyAlerts.length === 0 ? (
                  <p className="text-xs text-slate-500">No Tier 3 or Tier 4 safeguarding alerts for your school.</p>
                ) : (
                  data.safetyAlerts.map((al) => (
                    <div key={al._id} className="space-y-1 rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-xs">
                      <div className="flex justify-between font-bold text-rose-900">
                        <span>
                          Tier {al.severityTier} · {al.category}
                        </span>
                        <span className="uppercase">{al.status}</span>
                      </div>
                      <p className="text-slate-700">{al.redactedSummary}</p>
                    </div>
                  ))
                )}
              </section>

              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  Student Privacy Deletion Requests
                </h2>
                <div className="space-y-2.5">
                  <select
                    aria-label="Select student for deletion request"
                    value={delTargetId}
                    onChange={(e) => setDelTargetId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {data.users
                      .filter((u) => u.role === 'student')
                      .map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.displayName} ({s.email})
                        </option>
                      ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={delReason}
                    onChange={(e) => setDelReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={!delTargetId || busy}
                    onClick={() =>
                      setConfirmState({
                        open: true,
                        title: 'Queue Student Data Deletion Request?',
                        description:
                          'This logs a privacy deletion ticket for Platform Admin execution and permanent learner data purge.',
                        confirmLabel: 'Queue Deletion Request',
                        tone: 'danger',
                        action: async () => {
                          await apiFetch('/api/v1/privacy/deletion-requests', {
                            method: 'POST',
                            body: JSON.stringify({ targetUserId: delTargetId, reason: delReason }),
                          });
                          setNotice('Student data deletion request logged and queued.');
                          await loadOverview();
                        },
                      })
                    }
                    className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    Queue Data Deletion Request
                  </button>
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-2">
                  {data.deletionRequests.length === 0 ? (
                    <p className="text-xs text-slate-500">No deletion requests recorded yet.</p>
                  ) : (
                    data.deletionRequests.map((dr) => (
                      <div key={dr._id} className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5 text-xs">
                        <span>{dr.reason}</span>
                        <span className="font-semibold capitalize">{dr.status}</span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* AUDIT LOG */}
        {tab === 'audit' && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Immutable School Audit Log (PII-Redacted)</h2>
                <p className="text-xs text-slate-500">
                  Append-only operational trail. Raw audio and student transcripts are excluded.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  apiDownloadCsv(
                    `/api/v1/admin/school/audit-export?action=${encodeURIComponent(auditActionFilter)}&resourceType=${encodeURIComponent(auditTypeFilter)}&dateFrom=${encodeURIComponent(auditDateFrom)}&dateTo=${encodeURIComponent(auditDateTo)}`,
                    'school-audit-logs.csv'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
              <input
                type="search"
                placeholder="Filter action..."
                value={auditActionFilter}
                onChange={(e) => {
                  setAuditActionFilter(e.target.value);
                  setAuditPage(1);
                }}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs sm:col-span-2"
              />
              <select
                aria-label="Filter resource type"
                value={auditTypeFilter}
                onChange={(e) => {
                  setAuditTypeFilter(e.target.value);
                  setAuditPage(1);
                }}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">All Resource Types</option>
                <option value="auth">auth</option>
                <option value="user">user</option>
                <option value="school">school</option>
                <option value="classroom">classroom</option>
                <option value="guardian_consent">guardian_consent</option>
                <option value="deletion_request">deletion_request</option>
              </select>
              <input
                aria-label="Audit start date"
                type="date"
                value={auditDateFrom}
                onChange={(e) => {
                  setAuditDateFrom(e.target.value);
                  setAuditPage(1);
                }}
                className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-1.5">
                <input
                  aria-label="Audit end date"
                  type="date"
                  value={auditDateTo}
                  onChange={(e) => {
                    setAuditDateTo(e.target.value);
                    setAuditPage(1);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setAuditSort((s) => (s === 'newest' ? 'oldest' : 'newest'))}
                  className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50"
                >
                  {auditSort === 'newest' ? 'Newest' : 'Oldest'}
                </button>
              </div>
            </div>

            {pagedAudit.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No audit events match your filter criteria.
              </p>
            ) : (
              <div className="space-y-2">
                {pagedAudit.map((ev) => (
                  <div
                    key={ev._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <span>
                      <strong className="font-mono text-slate-900">{ev.action}</strong> • {ev.resourceType}
                    </span>
                    <span className="text-slate-500">{new Date(ev.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}

            {totalAuditPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                <span>
                  Page {auditPage} of {totalAuditPages} ({filteredAudit.length} events)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={auditPage <= 1}
                    onClick={() => setAuditPage((p) => p - 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={auditPage >= totalAuditPages}
                    onClick={() => setAuditPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </AdminSidebarLayout>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        tone={confirmState.tone}
        busy={busy}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false, action: null }))}
        onConfirm={() => runConfirmed(confirmState.action)}
      />
    </AppShell>
  );
}

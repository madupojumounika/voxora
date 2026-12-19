'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity as ActivityIcon,
  AlertTriangle,
  Download,
  FileText,
  FlaskConical,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { AdminSidebarLayout } from '@/components/admin/AdminSidebarLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { apiDownloadCsv, apiFetch, ApiClientError } from '@/lib/api';
import { CMS_PERMISSION_OPTIONS, type CmsPermission, type GradeBand } from '@/lib/types';

interface RubricDimension {
  key: 'delivery' | 'structure' | 'reasoning' | 'evidence' | 'rebuttal' | 'respectful_communication';
  label: string;
  category: 'delivery' | 'content';
  descriptors: {
    Emerging: string;
    Developing: string;
    Proficient: string;
    Strong: string;
  };
}

interface PlatformOverview {
  schools: Array<{
    _id: string;
    name: string;
    countryCode: string;
    locale: string;
    timezone: string;
    audioRetentionDays: number;
    status: 'pilot' | 'active' | 'suspended' | 'archived';
  }>;
  users: Array<{
    _id: string;
    displayName: string;
    email: string;
    role: string;
    status: 'active' | 'suspended';
    cmsPermissions?: CmsPermission[];
    schoolId?: { _id: string; name: string } | null;
  }>;
  activities: Array<{
    _id: string;
    title: string;
    promptText: string;
    scaffoldBullets?: string[];
    skillFocus?: string;
    type: 'speaking' | 'argument_lab' | 'ai_debate';
    gradeBand: GradeBand;
    difficulty: 'starter' | 'standard' | 'challenge';
    safetyCategory: string;
    publishedStatus: 'draft' | 'published' | 'archived';
  }>;
  moderationEvents: Array<{
    _id: string;
    severityTier: number;
    source: string;
    category: string;
    redactedSummary: string;
    status: string;
    resolutionNote?: string;
    createdAt?: string;
  }>;
  rubrics: Array<{
    _id: string;
    versionCode: string;
    gradeBand: GradeBand;
    status: 'draft' | 'published' | 'deprecated';
    dimensions: RubricDimension[];
  }>;
  quotas: Array<{
    _id: string;
    schoolId: { _id: string; name: string; status: string };
    maxDailySessionsPerStudent: number;
    maxDailyAudioMinutesPerStudent?: number;
    maxDailyLlmTokensPerStudent?: number;
    maxMonthlyAudioMinutes: number;
    usedMonthlyAudioMinutes: number;
    maxMonthlyLlmTokens: number;
    usedMonthlyLlmTokens: number;
  }>;
  auditEvents: Array<{
    _id: string;
    schoolId?: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    createdAt: string;
  }>;
  deletionRequests: Array<{ _id: string; targetUserId: string; status: string; reason: string }>;
  systemHealth: {
    dbStatus: string;
    aiMode: string;
    nodeEnv: string;
  };
}

interface RubricTestOutput {
  providerModel: string;
  promptVersion: string;
  evaluation: {
    delivery?: { status?: string; paceWpm?: number | null };
    contentDimensions: Array<{ key: string; level: string; note: string }>;
    whatWorked: string;
    oneImprovement: string;
    practiceSuggestion: string;
  };
}

const PAGE_SIZE = 10;

export default function PlatformAdminConsolePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<'schools' | 'content' | 'moderation' | 'rubrics' | 'quotas' | 'audit' | 'monitoring'>('moderation');
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'danger' | 'primary';
    action: (() => Promise<void>) | null;
  }>({ open: false, title: '', description: '', confirmLabel: 'Confirm', tone: 'danger', action: null });

  // Moderation
  const [tierFilter, setTierFilter] = useState<number>(0);
  const [modStatusFilter, setModStatusFilter] = useState<string>('all');
  const [modNotes, setModNotes] = useState<Record<string, string>>({});

  // Content CRUD
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newScaffolds, setNewScaffolds] = useState('');
  const [newSkillFocus, setNewSkillFocus] = useState('Structured Reasoning');
  const [newType, setNewType] = useState<'speaking' | 'argument_lab' | 'ai_debate'>('ai_debate');
  const [newBand, setNewBand] = useState<GradeBand>('lower_secondary');
  const [newDiff, setNewDiff] = useState<'starter' | 'standard' | 'challenge'>('standard');
  const [newSafetyCat, setNewSafetyCat] = useState('general_classroom');
  const [contentBandFilter, setContentBandFilter] = useState<string>('all');
  const [contentSearch, setContentSearch] = useState('');
  const [contentPage, setContentPage] = useState(1);

  // Schools CRUD & Provisioning
  const [editingSchoolId, setEditingSchoolId] = useState<string | null>(null);
  const [schoolName, setSchoolName] = useState('');
  const [countryCode, setCountryCode] = useState('US');
  const [schoolLocale, setSchoolLocale] = useState('en-US');
  const [schoolTz, setSchoolTz] = useState('UTC');
  const [schoolRetention, setSchoolRetention] = useState(30);
  const [schoolSearch, setSchoolSearch] = useState('');
  const [adminSchoolId, setAdminSchoolId] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminRole, setAdminRole] = useState<'school_admin' | 'teacher'>('school_admin');
  const [cmsAdminName, setCmsAdminName] = useState('');
  const [cmsAdminEmail, setCmsAdminEmail] = useState('');
  const [cmsAdminPassword, setCmsAdminPassword] = useState('');
  const [cmsAdminPerms, setCmsAdminPerms] = useState<CmsPermission[]>([
    'pages',
    'services',
    'blog',
    'media',
  ]);
  const [editingCmsUserId, setEditingCmsUserId] = useState<string | null>(null);
  const [editingCmsPerms, setEditingCmsPerms] = useState<CmsPermission[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userPage, setUserPage] = useState(1);

  // Rubrics create / edit / test
  const [newRubricCode, setNewRubricCode] = useState('');
  const [newRubricBand, setNewRubricBand] = useState<GradeBand>('lower_secondary');
  const [selectedRubricId, setSelectedRubricId] = useState<string | null>(null);
  const [draftDimensions, setDraftDimensions] = useState<RubricDimension[]>([]);
  const [testTranscript, setTestTranscript] = useState(
    'First, I believe schools should offer peer debate workshops because speaking regularly builds student confidence. For instance, students who practice organizing claims and evidence communicate more clearly in class.'
  );
  const [testMode, setTestMode] = useState<'speaking' | 'argument_lab' | 'ai_debate'>('speaking');
  const [testInputMode, setTestInputMode] = useState<'audio' | 'typed'>('typed');
  const [testResult, setTestResult] = useState<RubricTestOutput | null>(null);

  // Quotas edit
  const [editingQuotaSchoolId, setEditingQuotaSchoolId] = useState<string | null>(null);
  const [qDaily, setQDaily] = useState(10);
  const [qDailyAudio, setQDailyAudio] = useState(30);
  const [qDailyTokens, setQDailyTokens] = useState(50000);
  const [qAudio, setQAudio] = useState(3000);
  const [qTokens, setQTokens] = useState(10000000);

  // Audit filter
  const [auditActionFilter, setAuditActionFilter] = useState('');
  const [auditTypeFilter, setAuditTypeFilter] = useState('');
  const [auditSchoolFilter, setAuditSchoolFilter] = useState('');
  const [auditDateFrom, setAuditDateFrom] = useState('');
  const [auditDateTo, setAuditDateTo] = useState('');
  const [auditSort, setAuditSort] = useState<'newest' | 'oldest'>('newest');
  const [auditPage, setAuditPage] = useState(1);

  async function loadPlatform() {
    setLoadingData(true);
    try {
      const raw = await apiFetch<Partial<PlatformOverview>>('/api/v1/admin/platform/overview');
      const normalized: PlatformOverview = {
        schools: Array.isArray(raw.schools) ? raw.schools : [],
        users: Array.isArray(raw.users) ? raw.users : [],
        activities: Array.isArray(raw.activities) ? raw.activities : [],
        moderationEvents: Array.isArray(raw.moderationEvents) ? raw.moderationEvents : [],
        rubrics: Array.isArray(raw.rubrics) ? raw.rubrics : [],
        quotas: Array.isArray(raw.quotas) ? raw.quotas : [],
        auditEvents: Array.isArray(raw.auditEvents) ? raw.auditEvents : [],
        deletionRequests: Array.isArray(raw.deletionRequests) ? raw.deletionRequests : [],
        systemHealth: raw.systemHealth ?? {
          dbStatus: 'unknown',
          aiMode: 'deterministic-fallback',
          nodeEnv: 'production',
        },
      };
      setData(normalized);
      if (normalized.schools[0] && !adminSchoolId) setAdminSchoolId(normalized.schools[0]._id);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load Platform Admin console.');
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    if (!loading && !user) router.push('/login');
    if (user && user.role === 'platform_admin') loadPlatform().catch(() => {});
    if (user && user.role !== 'platform_admin') setLoadingData(false);
  }, [loading, user, router]);

  async function runConfirmed(action: (() => Promise<void>) | null) {
    if (!action) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
      setConfirmState((prev) => ({ ...prev, open: false, action: null }));
    }
  }

  async function resolveModeration(
    id: string,
    status: 'resolved' | 'escalated' | 'dismissed' | 'restrict_account'
  ) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const note = modNotes[id] || `Marked ${status.replace('_', ' ')} by Platform Admin`;
      await apiFetch('/api/v1/admin/moderation', {
        method: 'PATCH',
        body: JSON.stringify({ id, status, resolutionNote: note }),
      });
      setNotice(`Moderation event updated (${status.replace('_', ' ')}).`);
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update moderation ticket.');
    } finally {
      setBusy(false);
    }
  }

  async function saveActivity(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const scaffoldBullets = newScaffolds
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    try {
      const payload = {
        type: newType,
        title: newTitle.trim(),
        promptText: newPrompt.trim(),
        scaffoldBullets,
        skillFocus: newSkillFocus.trim() || 'Structured Reasoning',
        gradeBand: newBand,
        difficulty: newDiff,
        safetyCategory: newSafetyCat.trim() || 'general_classroom',
      };
      if (editingActivityId) {
        await apiFetch(`/api/v1/admin/content/activities/${editingActivityId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setNotice('Updated global catalogue item.');
      } else {
        await apiFetch('/api/v1/admin/content/activities', {
          method: 'POST',
          body: JSON.stringify({ ...payload, publishedStatus: 'published' }),
        });
        setNotice('Published new prompt/motion to global catalogue.');
      }
      setEditingActivityId(null);
      setNewTitle('');
      setNewPrompt('');
      setNewScaffolds('');
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save activity.');
    } finally {
      setBusy(false);
    }
  }

  async function setActivityStatus(id: string, publishedStatus: 'published' | 'archived') {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/content/activities/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ publishedStatus }),
      });
      setNotice(`Activity ${publishedStatus}.`);
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update status.');
    } finally {
      setBusy(false);
    }
  }

  async function saveSchool(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (editingSchoolId) {
        await apiFetch(`/api/v1/admin/platform/schools/${editingSchoolId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: schoolName.trim(),
            countryCode: countryCode.toUpperCase().trim(),
            locale: schoolLocale.trim(),
            timezone: schoolTz.trim(),
            audioRetentionDays: schoolRetention,
          }),
        });
        setNotice('Updated school tenant configuration.');
      } else {
        await apiFetch('/api/v1/admin/platform/schools', {
          method: 'POST',
          body: JSON.stringify({
            name: schoolName.trim(),
            countryCode: countryCode.toUpperCase().trim(),
            locale: schoolLocale.trim(),
            timezone: schoolTz.trim(),
            audioRetentionDays: schoolRetention,
          }),
        });
        setNotice('Provisioned new school tenant.');
      }
      setEditingSchoolId(null);
      setSchoolName('');
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save school.');
    } finally {
      setBusy(false);
    }
  }

  async function provisionAdmin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/v1/admin/platform/school-admins', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: adminSchoolId,
          displayName: adminName.trim(),
          email: adminEmail.trim(),
          role: adminRole,
        }),
      });
      setAdminName('');
      setAdminEmail('');
      setNotice(`Provisioned ${adminRole.replace('_', ' ')} account.`);
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not provision user.');
    } finally {
      setBusy(false);
    }
  }

  function togglePerm(list: CmsPermission[], perm: CmsPermission): CmsPermission[] {
    return list.includes(perm) ? list.filter((p) => p !== perm) : [...list, perm];
  }

  async function provisionContentAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (cmsAdminPerms.length === 0) {
      setError('Select at least one CMS permission for the Content Admin.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/v1/admin/platform/content-admins', {
        method: 'POST',
        body: JSON.stringify({
          displayName: cmsAdminName.trim(),
          email: cmsAdminEmail.trim(),
          password: cmsAdminPassword,
          cmsPermissions: cmsAdminPerms,
        }),
      });
      setCmsAdminName('');
      setCmsAdminEmail('');
      setCmsAdminPassword('');
      setNotice('Provisioned Content Admin account cleanly.');
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not provision Content Admin.');
    } finally {
      setBusy(false);
    }
  }

  async function saveContentAdminPerms(userId: string) {
    if (editingCmsPerms.length === 0) {
      setError('Select at least one CMS permission.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/v1/admin/platform/content-admins/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ cmsPermissions: editingCmsPerms }),
      });
      setEditingCmsUserId(null);
      setNotice('Updated Content Admin permissions.');
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not update CMS permissions.');
    } finally {
      setBusy(false);
    }
  }

  async function createRubric(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/v1/admin/rubrics', {
        method: 'POST',
        body: JSON.stringify({
          versionCode: newRubricCode.trim(),
          gradeBand: newRubricBand,
          status: 'draft',
        }),
      });
      setNewRubricCode('');
      setNotice('Created new draft rubric version ready for editing and testing.');
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not create rubric.');
    } finally {
      setBusy(false);
    }
  }

  async function cloneRubric(id: string) {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/rubrics/${id}/clone`, { method: 'POST' });
      setNotice('Cloned immutable rubric into editable draft.');
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to clone rubric.');
    } finally {
      setBusy(false);
    }
  }

  async function saveDraftRubric() {
    if (!selectedRubricId) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/rubrics/${selectedRubricId}`, {
        method: 'PATCH',
        body: JSON.stringify({ dimensions: draftDimensions }),
      });
      setNotice('Saved draft rubric descriptors.');
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save draft rubric.');
    } finally {
      setBusy(false);
    }
  }

  async function runRubricTest(rubricId: string) {
    setBusy(true);
    setError(null);
    setTestResult(null);
    try {
      const res = await apiFetch<RubricTestOutput>(`/api/v1/admin/rubrics/${rubricId}/test`, {
        method: 'POST',
        body: JSON.stringify({
          transcript: testTranscript,
          mode: testMode,
          inputMode: testInputMode,
        }),
      });
      setTestResult(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Rubric test failed.');
    } finally {
      setBusy(false);
    }
  }

  async function saveQuota(e: React.FormEvent) {
    e.preventDefault();
    if (!editingQuotaSchoolId) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/platform/quotas/${editingQuotaSchoolId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          maxDailySessionsPerStudent: qDaily,
          maxDailyAudioMinutesPerStudent: qDailyAudio,
          maxDailyLlmTokensPerStudent: qDailyTokens,
          maxMonthlyAudioMinutes: qAudio,
          maxMonthlyLlmTokens: qTokens,
        }),
      });
      setEditingQuotaSchoolId(null);
      setNotice('Updated per-school and per-user usage quota limits.');
      await loadPlatform();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update quota.');
    } finally {
      setBusy(false);
    }
  }

  const visibleModeration = useMemo(() => {
    if (!data) return [];
    return data.moderationEvents.filter((ev) => {
      const tierOk = !tierFilter || ev.severityTier === tierFilter;
      const statusOk = modStatusFilter === 'all' || ev.status === modStatusFilter;
      return tierOk && statusOk;
    });
  }, [data, tierFilter, modStatusFilter]);

  const visibleActivities = useMemo(() => {
    if (!data) return [];
    return data.activities.filter((a) => {
      const bandOk = contentBandFilter === 'all' || a.gradeBand === contentBandFilter;
      const qOk =
        !contentSearch ||
        a.title.toLowerCase().includes(contentSearch.toLowerCase()) ||
        a.safetyCategory.toLowerCase().includes(contentSearch.toLowerCase());
      return bandOk && qOk;
    });
  }, [data, contentBandFilter, contentSearch]);

  const totalContentPages = Math.max(1, Math.ceil(visibleActivities.length / PAGE_SIZE));
  const pagedActivities = visibleActivities.slice((contentPage - 1) * PAGE_SIZE, contentPage * PAGE_SIZE);

  const visibleSchools = useMemo(() => {
    if (!data) return [];
    return data.schools.filter(
      (s) => !schoolSearch || s.name.toLowerCase().includes(schoolSearch.toLowerCase())
    );
  }, [data, schoolSearch]);

  const visibleUsers = useMemo(() => {
    if (!data) return [];
    return data.users.filter(
      (u) =>
        !userSearch ||
        u.displayName.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(userSearch.toLowerCase())
    );
  }, [data, userSearch]);

  const totalUserPages = Math.max(1, Math.ceil(visibleUsers.length / PAGE_SIZE));
  const pagedUsers = visibleUsers.slice((userPage - 1) * PAGE_SIZE, userPage * PAGE_SIZE);

  const filteredAudit = useMemo(() => {
    if (!data) return [];
    const list = data.auditEvents.filter((ev) => {
      const actionOk =
        !auditActionFilter || ev.action.toLowerCase().includes(auditActionFilter.toLowerCase());
      const typeOk = !auditTypeFilter || ev.resourceType === auditTypeFilter;
      const schoolOk = !auditSchoolFilter || ev.schoolId === auditSchoolFilter;
      const created = new Date(ev.createdAt).getTime();
      const fromOk = !auditDateFrom || created >= new Date(auditDateFrom).getTime();
      const toOk =
        !auditDateTo || created <= new Date(`${auditDateTo}T23:59:59.999Z`).getTime();
      return actionOk && typeOk && schoolOk && fromOk && toOk;
    });
    return auditSort === 'newest' ? list : [...list].reverse();
  }, [data, auditActionFilter, auditTypeFilter, auditSchoolFilter, auditDateFrom, auditDateTo, auditSort]);

  const totalAuditPages = Math.max(1, Math.ceil(filteredAudit.length / PAGE_SIZE));
  const pagedAudit = filteredAudit.slice((auditPage - 1) * PAGE_SIZE, auditPage * PAGE_SIZE);

  if (loading || loadingData) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading Platform Admin Console...
        </div>
      </AppShell>
    );
  }

  if (user && user.role !== 'platform_admin') {
    return (
      <AppShell>
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          Access restricted to Platform Administrators. Your current role ({user.role.replace('_', ' ')}) does not permit global governance.
        </div>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell>
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          {error || 'Unable to load platform administration console.'}
        </div>
      </AppShell>
    );
  }

  const openModCount = data.moderationEvents.filter((m) => m.status === 'open' || m.status === 'escalated').length;
  const publishedRubricCount = data.rubrics.filter((r) => r.status === 'published').length;
  const queuedDeletions = data.deletionRequests.filter((d) => d.status === 'queued').length;
  const selectedRubric = data.rubrics.find((r) => r._id === selectedRubricId) || null;

  return (
    <AppShell>
      <AdminSidebarLayout
        badgeText="Platform Operations Console"
        title="Global Platform Governance"
        subtitle="Multi-tenant school provisioning, approved topic catalogue, Tier 1–4 moderation queue, immutable rubric versioning, quotas, audit logs, and system health."
        headerActions={
          <Link
            href="/admin/cms"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Open Website CMS
          </Link>
        }
        activeTab={tab}
        onSelectTab={(id) => setTab(id as typeof tab)}
        errorMsg={error}
        statusMsg={notice}
        onDismissAlerts={() => {
          setError(null);
          setNotice(null);
        }}
        navItems={[
          { id: 'moderation', label: 'Moderation Queue', description: 'Tier 1–4 safety escalation', badge: openModCount || undefined },
          { id: 'schools', label: 'Schools & Users', description: 'Tenants, staff & deletions', badge: data.schools.length },
          { id: 'content', label: 'Content Catalogue', description: 'Global prompts & motions', badge: data.activities.length },
          { id: 'rubrics', label: 'Rubric Manager', description: 'Version, test & publish', badge: data.rubrics.length },
          { id: 'quotas', label: 'Global Quotas', description: 'Per-school & per-user caps' },
          { id: 'audit', label: 'System Audit Logs', description: 'Cross-tenant trail & CSV' },
          { id: 'monitoring', label: 'System Monitoring', description: 'DB, AI provider & purge', badge: queuedDeletions || undefined },
        ]}
        kpis={[
          { label: 'School Tenants', value: data.schools.length, hint: `${data.schools.filter((s) => s.status === 'active').length} active / ${data.schools.filter((s) => s.status === 'pilot').length} pilot` },
          { label: 'Moderation Queue', value: openModCount, hint: `${data.moderationEvents.length} recent events`, tone: openModCount > 0 ? 'danger' : 'success' },
          { label: 'Published Rubrics', value: publishedRubricCount, hint: `${data.rubrics.length} total versions` },
          { label: 'System & AI Health', value: data.systemHealth.dbStatus, hint: data.systemHealth.aiMode, tone: data.systemHealth.dbStatus === 'connected' ? 'success' : 'warning' },
        ]}
      >
        {/* MODERATION QUEUE */}
        {tab === 'moderation' && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <ShieldAlert className="h-5 w-5 text-rose-600" aria-hidden="true" />
                  Tier 1–4 Moderation Queue
                </h2>
                <p className="text-xs text-slate-500">
                  Review redacted moderation summaries without exposing raw audio. Escalate Tier 3–4 incidents or restrict learner accounts.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="Filter by severity tier"
                  value={tierFilter}
                  onChange={(e) => setTierFilter(Number(e.target.value))}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                >
                  <option value={0}>All Tiers</option>
                  <option value={1}>Tier 1 (Soft Nudge)</option>
                  <option value={2}>Tier 2 (Blocked &amp; Guided)</option>
                  <option value={3}>Tier 3 (Serious / Alert)</option>
                  <option value={4}>Tier 4 (Safe Exit / Crisis)</option>
                </select>
                <select
                  aria-label="Filter by moderation status"
                  value={modStatusFilter}
                  onChange={(e) => setModStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="open">Open</option>
                  <option value="escalated">Escalated</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                </select>
              </div>
            </div>

            {visibleModeration.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                No moderation events match your selected filters.
              </p>
            ) : (
              <div className="space-y-3">
                {visibleModeration.map((ev) => (
                  <div
                    key={ev._id}
                    className={`space-y-3 rounded-xl border p-4 text-xs ${
                      ev.severityTier >= 3 ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200 bg-slate-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        Tier {ev.severityTier} • {ev.category} ({ev.source.replace('_', ' ')})
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold capitalize text-slate-700">
                        {ev.status}
                      </span>
                    </div>
                    <p className="text-slate-700">{ev.redactedSummary}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Resolution note..."
                        value={modNotes[ev._id] ?? ev.resolutionNote ?? ''}
                        onChange={(e) => setModNotes((prev) => ({ ...prev, [ev._id]: e.target.value }))}
                        className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => resolveModeration(ev._id, 'escalated')}
                        className="rounded-lg bg-amber-100 px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-200"
                      >
                        Escalate
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => resolveModeration(ev._id, 'resolved')}
                        className="rounded-lg bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-900 hover:bg-emerald-200"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => resolveModeration(ev._id, 'dismissed')}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold hover:bg-slate-50"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: 'Restrict Account & Suspend User?',
                            description:
                              'This resolves the ticket while immediately suspending the associated student account and revoking active sessions.',
                            confirmLabel: 'Restrict Account',
                            tone: 'danger',
                            action: () => resolveModeration(ev._id, 'restrict_account'),
                          })
                        }
                        className="rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700"
                      >
                        Restrict Account
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* SCHOOLS & USERS */}
        {tab === 'schools' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    {editingSchoolId ? 'Edit School Tenant' : `School Tenants (${visibleSchools.length})`}
                  </h2>
                  {editingSchoolId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSchoolId(null);
                        setSchoolName('');
                      }}
                      className="text-xs font-semibold text-slate-500 underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
                <form onSubmit={saveSchool} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      required
                      placeholder="School Name"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 sm:col-span-2"
                    />
                    <input
                      type="text"
                      required
                      maxLength={2}
                      placeholder="US"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-center uppercase"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Locale (en-US)"
                      value={schoolLocale}
                      onChange={(e) => setSchoolLocale(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Timezone"
                      value={schoolTz}
                      onChange={(e) => setSchoolTz(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={schoolRetention}
                      onChange={(e) => setSchoolRetention(Number(e.target.value))}
                      className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-700"
                  >
                    {editingSchoolId ? 'Save School Changes' : '+ Provision New School'}
                  </button>
                </form>

                <input
                  type="search"
                  placeholder="Search schools..."
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />

                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {visibleSchools.map((s) => (
                    <div
                      key={s._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {s.name} ({s.countryCode})
                        </p>
                        <p className="text-slate-500">
                          {s.locale} • {s.timezone} • {s.audioRetentionDays}d purge
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSchoolId(s._id);
                            setSchoolName(s.name);
                            setCountryCode(s.countryCode);
                            setSchoolLocale(s.locale);
                            setSchoolTz(s.timezone);
                            setSchoolRetention(s.audioRetentionDays);
                          }}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <select
                          aria-label={`Status for ${s.name}`}
                          value={s.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value as 'pilot' | 'active' | 'suspended' | 'archived';
                            const execUpdate = async () => {
                              await apiFetch(`/api/v1/admin/platform/schools/${s._id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: nextStatus }),
                              });
                              setNotice(`Updated ${s.name} to ${nextStatus}.`);
                              await loadPlatform();
                            };
                            if (nextStatus === 'suspended' || nextStatus === 'archived') {
                              setConfirmState({
                                open: true,
                                title: `${nextStatus === 'archived' ? 'Archive' : 'Suspend'} ${s.name}?`,
                                description: `Learners and teachers in ${s.name} will lose active speaking/debate access while ${nextStatus}.`,
                                confirmLabel: `Yes, ${nextStatus}`,
                                tone: 'danger',
                                action: execUpdate,
                              });
                            } else {
                              runConfirmed(execUpdate);
                            }
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 capitalize"
                        >
                          <option value="pilot">Pilot</option>
                          <option value="active">Active</option>
                          <option value="suspended">Suspended</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-bold text-slate-900">Provision School Admin / Staff</h2>
                <form onSubmit={provisionAdmin} className="space-y-2.5">
                  <select
                    aria-label="Target school"
                    value={adminSchoolId}
                    onChange={(e) => setAdminSchoolId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {data.schools.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Full Name"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <select
                      aria-label="Account role"
                      value={adminRole}
                      onChange={(e) => setAdminRole(e.target.value as 'school_admin' | 'teacher')}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="school_admin">School Admin</option>
                      <option value="teacher">Teacher</option>
                    </select>
                  </div>
                  <input
                    type="email"
                    required
                    placeholder="Institutional Email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Provision Account
                  </button>
                </form>
              </section>
            </div>

            {/* PROVISION CONTENT ADMIN FOR CMS */}
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Provision Content Admin (Website CMS)</h2>
                  <p className="text-xs text-slate-500">
                    Content Admins manage assigned Tavlori corporate website CMS modules only and have zero K-12 student or school tenant access.
                  </p>
                </div>
                <Link
                  href="/admin/cms"
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Open Website CMS &rarr;
                </Link>
              </div>
              <form onSubmit={provisionContentAdmin} className="space-y-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={cmsAdminName}
                    onChange={(e) => setCmsAdminName(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Corporate CMS Email"
                    value={cmsAdminEmail}
                    onChange={(e) => setCmsAdminEmail(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Temporary Password (8+ chars)"
                    value={cmsAdminPassword}
                    onChange={(e) => setCmsAdminPassword(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-700">Assigned CMS Module Permissions</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {CMS_PERMISSION_OPTIONS.map((opt) => (
                      <label
                        key={opt.key}
                        className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs hover:bg-slate-100"
                      >
                        <input
                          type="checkbox"
                          checked={cmsAdminPerms.includes(opt.key)}
                          onChange={() => setCmsAdminPerms((prev) => togglePerm(prev, opt.key))}
                          className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>
                          <span className="block font-semibold text-slate-800">{opt.label}</span>
                          <span className="block text-[10px] text-slate-500">{opt.description}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  + Provision Content Admin
                </button>
              </form>
            </section>

            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Global User Directory &amp; Session Revocation ({visibleUsers.length})
                </h2>
                <input
                  type="search"
                  placeholder="Search user name or email..."
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setUserPage(1);
                  }}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b text-slate-500">
                      <th className="py-2 pr-3">User</th>
                      <th className="py-2 pr-3">School</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {pagedUsers.map((u) => (
                      <tr key={u._id}>
                        <td className="py-2 pr-3 font-semibold text-slate-900">
                          {u.displayName} <span className="font-normal text-slate-400">({u.email})</span>
                        </td>
                        <td className="py-2 pr-3">{u.schoolId?.name || 'Global'}</td>
                        <td className="py-2 pr-3 capitalize">
                          <span>{u.role.replace('_', ' ')}</span>
                          {u.role === 'content_admin' && u.cmsPermissions && (
                            <span className="mt-1 block text-[10px] font-medium lowercase text-indigo-700">
                              [{u.cmsPermissions.join(', ')}]
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-3 capitalize">{u.status}</td>
                        <td className="flex flex-wrap gap-3 py-2">
                          {u.role === 'content_admin' && (
                            <button
                              type="button"
                              onClick={() => {
                                if (editingCmsUserId === u._id) {
                                  setEditingCmsUserId(null);
                                } else {
                                  setEditingCmsUserId(u._id);
                                  setEditingCmsPerms(u.cmsPermissions || []);
                                }
                              }}
                              className="font-semibold text-sky-700 hover:underline"
                            >
                              {editingCmsUserId === u._id ? 'Close Permissions' : 'CMS Scopes'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: u.status === 'active' ? 'Suspend User?' : 'Reactivate User?',
                                description: `Update access status for ${u.displayName} (${u.email}).`,
                                confirmLabel: u.status === 'active' ? 'Suspend' : 'Reactivate',
                                tone: u.status === 'active' ? 'danger' : 'primary',
                                action: async () => {
                                  await apiFetch(`/api/v1/admin/school/users/${u._id}/status`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({
                                      status: u.status === 'active' ? 'suspended' : 'active',
                                      reason: 'Platform Admin account action',
                                    }),
                                  });
                                  setNotice(`Updated status for ${u.displayName}.`);
                                  await loadPlatform();
                                },
                              })
                            }
                            className="font-semibold text-indigo-700 hover:underline"
                          >
                            {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: 'Revoke All Active Sessions?',
                                description: `Forces immediate token invalidation for ${u.displayName}. They must re-authenticate.`,
                                confirmLabel: 'Revoke Sessions',
                                tone: 'danger',
                                action: async () => {
                                  await apiFetch(`/api/v1/admin/platform/users/${u._id}/revoke-sessions`, {
                                    method: 'POST',
                                  });
                                  setNotice(`Revoked active JWT sessions for ${u.displayName}.`);
                                },
                              })
                            }
                            className="font-semibold text-rose-700 hover:underline"
                          >
                            Revoke Sessions
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {editingCmsUserId && (
                <div className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/50 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-900">
                      Edit Content Admin Permissions ({data.users.find((u) => u._id === editingCmsUserId)?.email})
                    </p>
                    <button
                      type="button"
                      onClick={() => setEditingCmsUserId(null)}
                      className="text-slate-500 underline"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {CMS_PERMISSION_OPTIONS.map((opt) => (
                      <label key={opt.key} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                        <input
                          type="checkbox"
                          checked={editingCmsPerms.includes(opt.key)}
                          onChange={() => setEditingCmsPerms((prev) => togglePerm(prev, opt.key))}
                        />
                        <span className="font-medium text-slate-800">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveContentAdminPerms(editingCmsUserId)}
                    className="rounded-lg bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-700"
                  >
                    Save CMS Permissions
                  </button>
                </div>
              )}
              {totalUserPages > 1 && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Page {userPage} of {totalUserPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={userPage <= 1}
                      onClick={() => setUserPage((p) => p - 1)}
                      className="rounded-lg border px-2.5 py-1 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={userPage >= totalUserPages}
                      onClick={() => setUserPage((p) => p + 1)}
                      className="rounded-lg border px-2.5 py-1 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* CONTENT CATALOGUE */}
        {tab === 'content' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <form onSubmit={saveActivity} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  {editingActivityId ? 'Edit Topic / Motion' : 'Create Topic / Motion'}
                </h2>
                {editingActivityId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingActivityId(null);
                      setNewTitle('');
                      setNewPrompt('');
                      setNewScaffolds('');
                    }}
                    className="text-xs text-slate-500 underline"
                  >
                    Cancel
                  </button>
                )}
              </div>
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
              <textarea
                rows={2}
                placeholder="Scaffold hints (one bullet per line)..."
                value={newScaffolds}
                onChange={(e) => setNewScaffolds(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Activity type"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as 'speaking' | 'argument_lab' | 'ai_debate')}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="speaking">Speaking Arena</option>
                  <option value="argument_lab">Argument Lab</option>
                  <option value="ai_debate">AI Debate</option>
                </select>
                <select
                  aria-label="Grade band"
                  value={newBand}
                  onChange={(e) => setNewBand(e.target.value as GradeBand)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="upper_primary">Upper Primary</option>
                  <option value="lower_secondary">Lower Secondary</option>
                  <option value="upper_secondary">Upper Secondary</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Difficulty"
                  value={newDiff}
                  onChange={(e) => setNewDiff(e.target.value as 'starter' | 'standard' | 'challenge')}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="starter">Starter</option>
                  <option value="standard">Standard</option>
                  <option value="challenge">Challenge</option>
                </select>
                <input
                  type="text"
                  value={newSkillFocus}
                  onChange={(e) => setNewSkillFocus(e.target.value)}
                  placeholder="Skill focus tag"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <input
                type="text"
                value={newSafetyCat}
                onChange={(e) => setNewSafetyCat(e.target.value)}
                placeholder="Safety tag (e.g. civic_policy)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {editingActivityId ? 'Save Changes' : 'Publish to Global Catalogue'}
              </button>
            </form>

            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Approved Catalogue ({visibleActivities.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="search"
                    placeholder="Search title or tag..."
                    value={contentSearch}
                    onChange={(e) => {
                      setContentSearch(e.target.value);
                      setContentPage(1);
                    }}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                  />
                  <select
                    aria-label="Filter activities by grade band"
                    value={contentBandFilter}
                    onChange={(e) => {
                      setContentBandFilter(e.target.value);
                      setContentPage(1);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  >
                    <option value="all">All Bands</option>
                    <option value="upper_primary">Upper Primary</option>
                    <option value="lower_secondary">Lower Secondary</option>
                    <option value="upper_secondary">Upper Secondary</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                {pagedActivities.map((a) => (
                  <div
                    key={a._id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs"
                  >
                    <div className="max-w-md">
                      <p className="font-semibold text-slate-900">{a.title}</p>
                      <p className="capitalize text-slate-500">
                        {a.type.replace('_', ' ')} • {a.gradeBand.replace('_', ' ')} • {a.difficulty} • Tag:{' '}
                        {a.skillFocus || a.safetyCategory}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                          a.publishedStatus === 'archived'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {a.publishedStatus}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingActivityId(a._id);
                          setNewTitle(a.title);
                          setNewPrompt(a.promptText);
                          setNewScaffolds((a.scaffoldBullets || []).join('\n'));
                          setNewSkillFocus(a.skillFocus || 'Structured Reasoning');
                          setNewType(a.type);
                          setNewBand(a.gradeBand);
                          setNewDiff(a.difficulty);
                          setNewSafetyCat(a.safetyCategory);
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActivityStatus(a._id, a.publishedStatus === 'archived' ? 'published' : 'archived')
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                      >
                        {a.publishedStatus === 'archived' ? 'Publish' : 'Archive'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {totalContentPages > 1 && (
                <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
                  <span>
                    Page {contentPage} of {totalContentPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={contentPage <= 1}
                      onClick={() => setContentPage((p) => p - 1)}
                      className="rounded-lg border px-2.5 py-1 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={contentPage >= totalContentPages}
                      onClick={() => setContentPage((p) => p + 1)}
                      className="rounded-lg border px-2.5 py-1 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* RUBRIC VERSION MANAGER */}
        {tab === 'rubrics' && (
          <div className="space-y-6">
            <form onSubmit={createRubric} className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="min-w-[200px] flex-1">
                <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="new-rubric-code">
                  New Rubric Version Code (starts as editable Draft)
                </label>
                <input
                  id="new-rubric-code"
                  type="text"
                  required
                  placeholder="e.g. v1.2-lower-sec"
                  value={newRubricCode}
                  onChange={(e) => setNewRubricCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="new-rubric-band">
                  Target Grade Band
                </label>
                <select
                  id="new-rubric-band"
                  value={newRubricBand}
                  onChange={(e) => setNewRubricBand(e.target.value as GradeBand)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="upper_primary">Upper Primary</option>
                  <option value="lower_secondary">Lower Secondary</option>
                  <option value="upper_secondary">Upper Secondary</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Draft Rubric
              </button>
            </form>

            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-slate-900">
                Rubric Versions (Published Versions Remain Immutable)
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {data.rubrics.map((r) => (
                  <div key={r._id} className="space-y-2.5 rounded-xl border border-slate-200 p-4 text-xs">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{r.versionCode}</p>
                      <p className="capitalize text-slate-600">{r.gradeBand.replace('_', ' ')}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 font-semibold capitalize ${
                          r.status === 'deprecated'
                            ? 'bg-slate-200 text-slate-700'
                            : r.status === 'draft'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {r.status}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRubricId(r._id);
                            setDraftDimensions(JSON.parse(JSON.stringify(r.dimensions || [])));
                            setTestResult(null);
                          }}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                        >
                          {r.status === 'draft' ? 'Edit / Test' : 'Preview / Test'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => cloneRubric(r._id)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                        >
                          Clone
                        </button>
                        {r.status === 'draft' && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: `Publish Rubric ${r.versionCode}?`,
                                description:
                                  'Once published, rubric descriptors become permanently immutable and can only be cloned to a new draft.',
                                confirmLabel: 'Publish Rubric',
                                tone: 'primary',
                                action: async () => {
                                  await apiFetch(`/api/v1/admin/rubrics/${r._id}/publish`, { method: 'PATCH' });
                                  setNotice(`Published ${r.versionCode}.`);
                                  await loadPlatform();
                                },
                              })
                            }
                            className="rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white"
                          >
                            Publish
                          </button>
                        )}
                        {r.status === 'published' && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: `Deprecate Rubric ${r.versionCode}?`,
                                description:
                                  'Deprecating stops new sessions from picking this version while keeping past FeedbackReports bound.',
                                confirmLabel: 'Deprecate',
                                tone: 'danger',
                                action: async () => {
                                  await apiFetch(`/api/v1/admin/rubrics/${r._id}/deprecate`, { method: 'PATCH' });
                                  setNotice(`Deprecated ${r.versionCode}.`);
                                  await loadPlatform();
                                },
                              })
                            }
                            className="rounded-lg border border-rose-300 px-2.5 py-1 font-semibold text-rose-700"
                          >
                            Deprecate
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {selectedRubric && (
              <div className="space-y-6">
                <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {selectedRubric.status === 'draft' ? 'Edit Draft Descriptors' : 'Preview Descriptors'}:{' '}
                        <code>{selectedRubric.versionCode}</code>
                      </h3>
                      <p className="text-xs text-slate-500">
                        {selectedRubric.status === 'draft'
                          ? 'Update 4-level descriptors below and save before publishing.'
                          : 'Published/deprecated rubrics are read-only for historical feedback integrity.'}
                      </p>
                    </div>
                    {selectedRubric.status === 'draft' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={saveDraftRubric}
                        className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                      >
                        Save Draft Descriptors
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {draftDimensions.map((dim, idx) => (
                      <div key={dim.key} className="space-y-2 rounded-xl border border-slate-200 p-4 text-xs">
                        <p className="text-sm font-bold text-slate-900">
                          {dim.label} ({dim.category})
                        </p>
                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {(['Emerging', 'Developing', 'Proficient', 'Strong'] as const).map((lvl) => (
                            <div key={lvl}>
                              <label className="mb-1 block font-semibold text-slate-600">{lvl}</label>
                              <textarea
                                rows={2}
                                disabled={selectedRubric.status !== 'draft'}
                                value={dim.descriptors[lvl]}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftDimensions((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? { ...item, descriptors: { ...item.descriptors, [lvl]: val } }
                                        : item
                                    )
                                  );
                                }}
                                className="w-full rounded-lg border border-slate-300 p-2 text-xs disabled:bg-slate-50"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Sandbox Rubric Test Tool */}
                <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <FlaskConical className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    Test Rubric Against Sample Transcript ({selectedRubric.versionCode})
                  </h3>
                  <textarea
                    rows={3}
                    value={testTranscript}
                    onChange={(e) => setTestTranscript(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-3 text-xs"
                  />
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <select
                      aria-label="Test activity mode"
                      value={testMode}
                      onChange={(e) => setTestMode(e.target.value as 'speaking' | 'argument_lab' | 'ai_debate')}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    >
                      <option value="speaking">Speaking Arena</option>
                      <option value="argument_lab">Argument Lab</option>
                      <option value="ai_debate">AI Debate</option>
                    </select>
                    <select
                      aria-label="Test input mode"
                      value={testInputMode}
                      onChange={(e) => setTestInputMode(e.target.value as 'audio' | 'typed')}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    >
                      <option value="typed">Typed Fallback (Delivery Not Assessed)</option>
                      <option value="audio">Audio Mode</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runRubricTest(selectedRubric._id)}
                      className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800"
                    >
                      Run Sandbox Test
                    </button>
                  </div>

                  {testResult && (
                    <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 text-xs">
                      <p className="font-bold text-indigo-950">
                        Engine: {testResult.providerModel} ({testResult.promptVersion}) · Delivery Status:{' '}
                        {testResult.evaluation.delivery?.status || 'evaluated'}
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {testResult.evaluation.contentDimensions.map((d) => (
                          <div key={d.key} className="rounded-lg border border-indigo-100 bg-white p-2.5">
                            <span className="font-bold capitalize">{d.key.replace('_', ' ')}:</span>{' '}
                            <span className="font-semibold text-indigo-700">{d.level}</span>
                            <p className="mt-0.5 text-slate-600">{d.note}</p>
                          </div>
                        ))}
                      </div>
                      <p className="text-slate-700">
                        <strong>What Worked:</strong> {testResult.evaluation.whatWorked}
                      </p>
                      <p className="text-slate-700">
                        <strong>One Improvement:</strong> {testResult.evaluation.oneImprovement}
                      </p>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        )}

        {/* GLOBAL QUOTAS */}
        {tab === 'quotas' && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Global &amp; Per-School Usage Quotas
              </h2>
              <p className="text-xs text-slate-500">
                Configure per-user daily caps and per-school monthly audio/token limits enforced server-side before AI/STT calls.
              </p>
            </div>
            <div className="space-y-3">
              {data.quotas.map((q) => {
                const sId = q.schoolId?._id;
                const audioPct = Math.min(100, Math.round((q.usedMonthlyAudioMinutes / Math.max(q.maxMonthlyAudioMinutes, 1)) * 100));
                const tokenPct = Math.min(100, Math.round((q.usedMonthlyLlmTokens / Math.max(q.maxMonthlyLlmTokens, 1)) * 100));
                const highAlert = audioPct >= 80 || tokenPct >= 80;
                return (
                  <div key={q._id} className="space-y-3 rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                          {q.schoolId?.name || 'School'}
                          {highAlert && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              {Math.max(audioPct, tokenPct) >= 100 ? '100% Cap Reached' : '80%+ Warning'}
                            </span>
                          )}
                        </p>
                        <p className="text-slate-500">
                          Daily/Student: {q.maxDailySessionsPerStudent} sessions · {q.maxDailyAudioMinutesPerStudent ?? 30}m audio ·{' '}
                          {(q.maxDailyLlmTokensPerStudent ?? 50000).toLocaleString()} tokens
                        </p>
                        <p className="text-slate-500">
                          Monthly Pool: {q.usedMonthlyAudioMinutes}/{q.maxMonthlyAudioMinutes}m audio ({audioPct}%) ·{' '}
                          {q.usedMonthlyLlmTokens.toLocaleString()}/{q.maxMonthlyLlmTokens.toLocaleString()} tokens ({tokenPct}%)
                        </p>
                      </div>
                      {sId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQuotaSchoolId(sId);
                            setQDaily(q.maxDailySessionsPerStudent);
                            setQDailyAudio(q.maxDailyAudioMinutesPerStudent ?? 30);
                            setQDailyTokens(q.maxDailyLlmTokensPerStudent ?? 50000);
                            setQAudio(q.maxMonthlyAudioMinutes);
                            setQTokens(q.maxMonthlyLlmTokens);
                          }}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-50"
                        >
                          Edit Limits
                        </button>
                      )}
                    </div>

                    {editingQuotaSchoolId === sId && (
                      <form onSubmit={saveQuota} className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-6">
                        <div>
                          <label className="mb-1 block font-semibold">Daily Sessions</label>
                          <input type="number" min={1} value={qDaily} onChange={(e) => setQDaily(Number(e.target.value))} className="w-full rounded-lg border px-2 py-1.5" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold">User Daily Audio (m)</label>
                          <input type="number" min={5} value={qDailyAudio} onChange={(e) => setQDailyAudio(Number(e.target.value))} className="w-full rounded-lg border px-2 py-1.5" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold">User Daily Tokens</label>
                          <input type="number" min={2000} value={qDailyTokens} onChange={(e) => setQDailyTokens(Number(e.target.value))} className="w-full rounded-lg border px-2 py-1.5" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold">School Monthly Audio</label>
                          <input type="number" min={60} value={qAudio} onChange={(e) => setQAudio(Number(e.target.value))} className="w-full rounded-lg border px-2 py-1.5" />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold">School Monthly Tokens</label>
                          <input type="number" min={10000} value={qTokens} onChange={(e) => setQTokens(Number(e.target.value))} className="w-full rounded-lg border px-2 py-1.5" />
                        </div>
                        <div className="flex items-end gap-1.5">
                          <button type="submit" disabled={busy} className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white">Save</button>
                          <button type="button" onClick={() => setEditingQuotaSchoolId(null)} className="rounded-lg border px-3 py-1.5 font-semibold">Cancel</button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* SYSTEM AUDIT LOGS */}
        {tab === 'audit' && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Global System Audit Logs</h2>
                <p className="text-xs text-slate-500">Immutable cross-tenant governance events with zero raw audio or transcript exposure.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  apiDownloadCsv(
                    `/api/v1/admin/platform/audit-export?action=${encodeURIComponent(auditActionFilter)}&resourceType=${encodeURIComponent(auditTypeFilter)}&schoolId=${encodeURIComponent(auditSchoolFilter)}&dateFrom=${encodeURIComponent(auditDateFrom)}&dateTo=${encodeURIComponent(auditDateTo)}`,
                    'platform-audit-logs.csv'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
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
                <option value="">All Resources</option>
                <option value="auth">auth</option>
                <option value="user">user</option>
                <option value="school">school</option>
                <option value="activity">activity</option>
                <option value="rubric_version">rubric_version</option>
                <option value="moderation_event">moderation_event</option>
                <option value="usage_quota">usage_quota</option>
                <option value="deletion_request">deletion_request</option>
              </select>
              <select
                aria-label="Filter school tenant"
                value={auditSchoolFilter}
                onChange={(e) => {
                  setAuditSchoolFilter(e.target.value);
                  setAuditPage(1);
                }}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">All Schools</option>
                {data.schools.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                aria-label="Start date"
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
                  aria-label="End date"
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

        {/* SYSTEM MONITORING & RETENTION */}
        {tab === 'monitoring' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <ActivityIcon className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Database Status
                </p>
                <p className="mt-1 text-xl font-bold capitalize text-slate-900">{data.systemHealth.dbStatus}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">AI / STT Provider Routing</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{data.systemHealth.aiMode}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Environment Mode</p>
                <p className="mt-1 text-xl font-bold capitalize text-slate-900">{data.systemHealth.nodeEnv}</p>
              </div>
            </div>

            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Privacy Deletions &amp; Audio Retention Purge</h2>
                  <p className="text-xs text-slate-500">
                    Execute pending learner deletion tickets or trigger expired private audio purge across schools.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: 'Run Platform Retention Audio Purge?',
                      description:
                        'Deletes private audio files older than each school’s retention policy window while preserving transcripts and feedback reports.',
                      confirmLabel: 'Run Retention Purge',
                      tone: 'primary',
                      action: async () => {
                        const res = await apiFetch<{ purgedSubmissions: number }>(
                          '/api/v1/admin/platform/retention-purge',
                          { method: 'POST' }
                        );
                        setNotice(`Retention purge complete: cleared ${res.purgedSubmissions} expired audio files.`);
                        await loadPlatform();
                      },
                    })
                  }
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Run Retention Purge
                </button>
              </div>

              {data.deletionRequests.length === 0 ? (
                <p className="text-xs text-slate-500">No deletion requests queued.</p>
              ) : (
                <div className="space-y-2">
                  {data.deletionRequests.map((dr) => (
                    <div
                      key={dr._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{dr.reason}</p>
                        <p className="capitalize text-slate-500">Status: {dr.status}</p>
                      </div>
                      {dr.status === 'queued' && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: 'Execute Learner Data Purge?',
                              description:
                                'Permanently removes the learner’s sessions, submissions, private audio files, drafts, and redacts their user record.',
                              confirmLabel: 'Execute Permanent Purge',
                              tone: 'danger',
                              action: async () => {
                                const res = await apiFetch<{ purgedSessionCount: number }>(
                                  `/api/v1/admin/platform/deletions/${dr._id}/execute`,
                                  { method: 'POST' }
                                );
                                setNotice(`Deleted ${res.purgedSessionCount} sessions & redacted learner profile.`);
                                await loadPlatform();
                              },
                            })
                          }
                          className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
                        >
                          Execute Purge
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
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

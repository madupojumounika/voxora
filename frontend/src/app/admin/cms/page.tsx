'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { AdminSidebarLayout, type AdminNavItem } from '@/components/admin/AdminSidebarLayout';
import { ConfirmModal } from '@/components/admin/ConfirmModal';
import { apiFetch, ApiClientError } from '@/lib/api';
import { getDefaultDashboardRoute } from '@/lib/types';
import type { CmsConfirmConfig, CmsOverviewResponse } from '@/components/admin/cms/cmsTypes';
import { MediaManagerSection } from '@/components/admin/cms/MediaManagerSection';
import { CareersSection, EnquiriesSection } from '@/components/admin/cms/CareersAndEnquiriesSections';
import {
  BlogSection,
  ClientsSection,
  CmsPreviewModal,
  FaqsSection,
  LegalSection,
  PagesSection,
  ServicesSection,
  SiteSettingsSection,
  TestimonialsSection,
} from '@/components/admin/cms/EditorialSections';

type CmsTabId =
  | 'settings'
  | 'pages'
  | 'services'
  | 'blog'
  | 'careers'
  | 'clients'
  | 'testimonials'
  | 'faqs'
  | 'legal'
  | 'enquiries'
  | 'media';

export default function AdminCmsConsolePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<CmsOverviewResponse | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CmsTabId>('pages');

  const [confirmState, setConfirmState] = useState<(CmsConfirmConfig & { open: boolean }) | null>(null);
  const [previewData, setPreviewData] = useState<{
    title: string;
    subtitle: string;
    sections: Array<{ heading: string; body: string }>;
  } | null>(null);

  const isAuthorizedRole = user?.role === 'platform_admin' || user?.role === 'content_admin';

  async function loadCmsOverview() {
    setLoadingData(true);
    try {
      const overview = await apiFetch<CmsOverviewResponse>('/api/v1/admin/cms/overview');
      setData(overview);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load Website CMS workspace.');
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
      return;
    }
    if (user && isAuthorizedRole) {
      loadCmsOverview().catch(() => {});
    } else if (user) {
      setLoadingData(false);
    }
  }, [loading, user, isAuthorizedRole, router]);

  const navItems = useMemo<AdminNavItem[]>(() => {
    if (!data) return [];
    const p = data.permissions;
    const all: Array<{ id: CmsTabId; allowed: boolean; label: string; description: string; badge?: number }> = [
      { id: 'settings', allowed: Boolean(p.settings), label: 'Site Settings', description: 'Brand info, contact & SEO' },
      { id: 'pages', allowed: Boolean(p.pages), label: 'Pages & Sections', description: '10 website pages & hero blocks', badge: data.pages.length },
      { id: 'services', allowed: Boolean(p.services), label: 'Services / Products', description: 'Offerings, features & CTAs', badge: data.services.length },
      { id: 'blog', allowed: Boolean(p.blog), label: 'Blog / Insights', description: 'Articles & announcements', badge: data.posts.length },
      { id: 'careers', allowed: Boolean(p.careers), label: 'Careers & Apps', description: 'Roles & private resumes', badge: data.careers.length + data.applications.length },
      { id: 'clients', allowed: Boolean(p.clients), label: 'Clients & Partners', description: 'Verified partner directory', badge: data.clients.length },
      { id: 'testimonials', allowed: Boolean(p.testimonials), label: 'Testimonials', description: 'Verified customer quotes', badge: data.testimonials.length },
      { id: 'faqs', allowed: Boolean(p.faqs), label: 'FAQs Manager', description: 'Categorized help questions', badge: data.faqs.length },
      { id: 'legal', allowed: Boolean(p.legal), label: 'Legal Policies', description: 'Privacy Policy & Terms', badge: data.legalDocs.length },
      { id: 'enquiries', allowed: Boolean(p.enquiries), label: 'Contact Enquiries', description: 'Inbound leads & triage', badge: data.enquiries.filter((e) => e.status === 'new').length || undefined },
      { id: 'media', allowed: Boolean(p.media), label: 'Media Library', description: 'Images, banners & videos', badge: data.media.length },
    ];
    return all
      .filter((item) => item.allowed)
      .map(({ id, label, description, badge }) => ({ id, label, description, badge }));
  }, [data]);

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((item) => item.id === activeTab)) {
      setActiveTab(navItems[0].id as CmsTabId);
    }
  }, [navItems, activeTab]);

  async function handleSuccess(msg: string) {
    setError(null);
    setNotice(msg);
    await loadCmsOverview();
  }

  async function executeConfirm() {
    if (!confirmState) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await confirmState.action();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
      setConfirmState(null);
    }
  }

  if (loading || loadingData) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading Tavlori CMS Studio...
        </div>
      </AppShell>
    );
  }

  if (!user) return null;

  if (!isAuthorizedRole) {
    return (
      <AppShell>
        <div role="alert" className="max-w-2xl mx-auto rounded-2xl border border-rose-200 bg-rose-50 p-6 space-y-3 text-sm text-rose-900">
          <p className="font-bold">Access Restricted — Corporate Website CMS</p>
          <p>
            Only Platform Administrators and provisioned Content Administrators may access Tavlori Website CMS management. Your account ({user.role.replace('_', ' ')}) remains scoped to your K-12 role.
          </p>
          <Link
            href={getDefaultDashboardRoute(user)}
            className="inline-flex items-center rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
          >
            Return to My Workspace
          </Link>
        </div>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell>
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          {error || 'Unable to load Website CMS workspace.'}
        </div>
      </AppShell>
    );
  }

  const canPublish = Boolean(data.permissions.publish);
  const publishedPagesCount = data.pages.filter((p) => p.status === 'published').length;
  const openCareersCount = data.careers.filter((c) => c.status === 'open').length;
  const newEnquiriesCount = data.enquiries.filter((e) => e.status === 'new').length;

  return (
    <AppShell>
      <AdminSidebarLayout
        badgeText={user.role === 'platform_admin' ? 'Platform Admin • Website CMS' : 'Content Admin • Website CMS'}
        title="Tavlori Corporate Website CMS"
        subtitle="Manage corporate pages, services, insights, media assets, career openings, candidate resumes, FAQs, legal drafts, and contact enquiries."
        activeTab={activeTab}
        onSelectTab={(id) => setActiveTab(id as CmsTabId)}
        errorMsg={error}
        statusMsg={notice}
        onDismissAlerts={() => {
          setError(null);
          setNotice(null);
        }}
        headerActions={
          <>
            <span
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                canPublish
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {canPublish ? 'Publish Authority Enabled' : 'Draft Author (No Live Publish)'}
            </span>
            {user.role === 'platform_admin' && (
              <Link
                href="/admin/platform"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Platform Console
              </Link>
            )}
          </>
        }
        navItems={navItems}
        kpis={[
          {
            label: 'Published Pages',
            value: data.permissions.pages ? `${publishedPagesCount} / ${data.pages.length}` : 'Restricted',
            hint: data.permissions.pages ? 'Corporate site routes' : 'Module not assigned',
          },
          {
            label: 'Services & Blog',
            value:
              data.permissions.services || data.permissions.blog
                ? `${data.services.length} / ${data.posts.length}`
                : 'Restricted',
            hint: 'Offerings / Insights count',
          },
          {
            label: 'Careers & Applicants',
            value: data.permissions.careers ? `${openCareersCount} / ${data.applications.length}` : 'Restricted',
            hint: data.permissions.careers ? 'Open roles / Resumes' : 'Module not assigned',
          },
          {
            label: 'New Enquiries',
            value: data.permissions.enquiries ? newEnquiriesCount : 'Restricted',
            hint: data.permissions.media ? `${data.media.length} media assets uploaded` : 'Media restricted',
            tone: data.permissions.enquiries && newEnquiriesCount > 0 ? 'warning' : 'default',
          },
        ]}
      >
        {navItems.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            No CMS modules are assigned to your Content Admin account yet. Contact a Platform Administrator to enable module permissions.
          </section>
        ) : (
          <>
            {activeTab === 'settings' && data.permissions.settings && (
              <SiteSettingsSection
                settings={data.settings}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
              />
            )}

            {activeTab === 'pages' && data.permissions.pages && (
              <PagesSection
                pages={data.pages}
                media={data.media}
                canPublish={canPublish}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
                onPreview={(p) => setPreviewData(p)}
              />
            )}

            {activeTab === 'services' && data.permissions.services && (
              <ServicesSection
                services={data.services}
                media={data.media}
                canPublish={canPublish}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
              />
            )}

            {activeTab === 'blog' && data.permissions.blog && (
              <BlogSection
                posts={data.posts}
                media={data.media}
                canPublish={canPublish}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
                onPreview={(p) => setPreviewData(p)}
              />
            )}

            {activeTab === 'careers' && data.permissions.careers && (
              <CareersSection
                careers={data.careers}
                applications={data.applications}
                canPublish={canPublish}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
              />
            )}

            {activeTab === 'clients' && data.permissions.clients && (
              <ClientsSection
                clients={data.clients}
                media={data.media}
                canPublish={canPublish}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
              />
            )}

            {activeTab === 'testimonials' && data.permissions.testimonials && (
              <TestimonialsSection
                testimonials={data.testimonials}
                media={data.media}
                canPublish={canPublish}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
              />
            )}

            {activeTab === 'faqs' && data.permissions.faqs && (
              <FaqsSection
                faqs={data.faqs}
                canPublish={canPublish}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
              />
            )}

            {activeTab === 'legal' && data.permissions.legal && (
              <LegalSection
                legalDocs={data.legalDocs}
                canPublish={canPublish}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                onPreview={(p) => setPreviewData(p)}
              />
            )}

            {activeTab === 'enquiries' && data.permissions.enquiries && (
              <EnquiriesSection
                enquiries={data.enquiries}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
              />
            )}

            {activeTab === 'media' && data.permissions.media && (
              <MediaManagerSection
                media={data.media}
                busy={busy}
                setBusy={setBusy}
                onSuccess={handleSuccess}
                onError={setError}
                askConfirm={(cfg) => setConfirmState({ ...cfg, open: true })}
              />
            )}
          </>
        )}
      </AdminSidebarLayout>

      <ConfirmModal
        open={Boolean(confirmState?.open)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        tone={confirmState?.tone || 'danger'}
        busy={busy}
        onCancel={() => setConfirmState(null)}
        onConfirm={executeConfirm}
      />

      <CmsPreviewModal preview={previewData} onClose={() => setPreviewData(null)} />
    </AppShell>
  );
}

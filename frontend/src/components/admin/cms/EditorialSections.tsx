'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Eye, Plus, Trash2 } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import type {
  BlogPostDoc,
  ClientPartnerDoc,
  CmsPageDoc,
  CmsPageSection,
  CmsSectionCommonProps,
  FaqDoc,
  LegalDoc,
  MediaAssetDoc,
  ServiceDoc,
  SiteSettingsDoc,
  TestimonialDoc,
} from './cmsTypes';

function QuickPublishButton({
  status,
  canPublish,
  busy,
  onToggle,
}: {
  status: 'draft' | 'published';
  canPublish: boolean;
  busy: boolean;
  onToggle: (nextStatus: 'draft' | 'published') => void;
}) {
  if (!canPublish) return null;
  const nextStatus = status === 'published' ? 'draft' : 'published';
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => onToggle(nextStatus)}
      className={`rounded-lg px-2.5 py-1 font-semibold transition disabled:opacity-50 ${
        status === 'published'
          ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
          : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
      }`}
    >
      {status === 'published' ? 'Unpublish' : 'Publish'}
    </button>
  );
}

function MediaUrlInput({
  label,
  value,
  onChange,
  media,
  placeholder = '/api/v1/public/media/... or /images/...',
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  media: MediaAssetDoc[];
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-semibold text-slate-600">{label}</label>
      <div className="flex flex-col gap-1.5 sm:flex-row">
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono"
        />
        {media.length > 0 && (
          <select
            aria-label={`Choose ${label} from media library`}
            value=""
            onChange={(e) => {
              if (e.target.value) onChange(e.target.value);
            }}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:max-w-[200px]"
          >
            <option value="">Insert uploaded media...</option>
            {media.map((m) => (
              <option key={m._id} value={m.publicUrl}>
                {m.title} ({m.category})
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

// ---------------- PREVIEW MODAL ----------------
export function CmsPreviewModal({
  preview,
  onClose,
}: {
  preview: { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> } | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preview, onClose]);

  if (!preview) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cms-preview-title"
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
          <div>
            <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
              Authenticated Preview
            </span>
            <h3 id="cms-preview-title" className="mt-1 text-xl font-bold text-slate-900">
              {preview.title}
            </h3>
            <p className="text-xs text-slate-500">{preview.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>

        <div className="space-y-4">
          {preview.sections.map((sec, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-1.5">
              <h4 className="text-sm font-bold text-slate-900">{sec.heading}</h4>
              <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">{sec.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------- 1. SITE SETTINGS ----------------
interface SiteSettingsSectionProps extends CmsSectionCommonProps {
  settings: SiteSettingsDoc | null;
}

export function SiteSettingsSection({
  settings,
  busy,
  setBusy,
  onSuccess,
  onError,
}: SiteSettingsSectionProps) {
  const [brandName, setBrandName] = useState(settings?.brandName || 'Tavlori');
  const [tagline, setTagline] = useState(settings?.tagline || '');
  const [vision, setVision] = useState(settings?.vision || '');
  const [mission, setMission] = useState(settings?.mission || '');
  const [contactEmail, setContactEmail] = useState(settings?.contactEmail || '');
  const [supportPhone, setSupportPhone] = useState(settings?.supportPhone || '');
  const [businessAddress, setBusinessAddress] = useState(settings?.businessAddress || '');
  const [businessHours, setBusinessHours] = useState(settings?.businessHours || '');
  const [linkedin, setLinkedin] = useState(settings?.socialLinks?.linkedin || '');
  const [twitter, setTwitter] = useState(settings?.socialLinks?.twitter || '');
  const [youtube, setYoutube] = useState(settings?.socialLinks?.youtube || '');
  const [defaultSeoTitle, setDefaultSeoTitle] = useState(settings?.defaultSeoTitle || '');
  const [defaultSeoDescription, setDefaultSeoDescription] = useState(settings?.defaultSeoDescription || '');

  useEffect(() => {
    if (!settings) return;
    setBrandName(settings.brandName || 'Tavlori');
    setTagline(settings.tagline || '');
    setVision(settings.vision || '');
    setMission(settings.mission || '');
    setContactEmail(settings.contactEmail || '');
    setSupportPhone(settings.supportPhone || '');
    setBusinessAddress(settings.businessAddress || '');
    setBusinessHours(settings.businessHours || '');
    setLinkedin(settings.socialLinks?.linkedin || '');
    setTwitter(settings.socialLinks?.twitter || '');
    setYoutube(settings.socialLinks?.youtube || '');
    setDefaultSeoTitle(settings.defaultSeoTitle || '');
    setDefaultSeoDescription(settings.defaultSeoDescription || '');
  }, [settings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/v1/admin/cms/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          brandName,
          tagline,
          vision,
          mission,
          contactEmail,
          supportPhone,
          businessAddress,
          businessHours,
          socialLinks: { linkedin, twitter, youtube },
          defaultSeoTitle,
          defaultSeoDescription,
        }),
      });
      await onSuccess('Saved Tavlori global site settings.');
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to save site settings.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
      <div>
        <h2 className="text-base font-bold text-slate-900">Site Settings &amp; Brand Configuration</h2>
        <p className="text-xs text-slate-500">
          Replace bracketed `[Placeholder: ...]` entries with approved Tavlori business contact and SEO metadata as they are finalized.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Brand Name</label>
            <input
              type="text"
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Tagline</label>
            <input
              type="text"
              required
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Vision</label>
            <textarea
              rows={3}
              value={vision}
              onChange={(e) => setVision(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Mission</label>
            <textarea
              rows={3}
              value={mission}
              onChange={(e) => setMission(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Contact Email</label>
            <input
              type="text"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Support Phone</label>
            <input
              type="text"
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Business Address</label>
            <input
              type="text"
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Business Hours</label>
            <input
              type="text"
              value={businessHours}
              onChange={(e) => setBusinessHours(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            placeholder="LinkedIn URL"
            value={linkedin}
            onChange={(e) => setLinkedin(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            type="text"
            placeholder="X / Twitter URL"
            value={twitter}
            onChange={(e) => setTwitter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
          <input
            type="text"
            placeholder="YouTube URL"
            value={youtube}
            onChange={(e) => setYoutube(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Default SEO Title</label>
            <input
              type="text"
              value={defaultSeoTitle}
              onChange={(e) => setDefaultSeoTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Default SEO Description</label>
            <input
              type="text"
              value={defaultSeoDescription}
              onChange={(e) => setDefaultSeoDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Save Site Settings
          </button>
        </div>
      </form>
    </section>
  );
}

// ---------------- 2. PAGES & SECTIONS ----------------
interface PagesSectionProps extends CmsSectionCommonProps {
  pages: CmsPageDoc[];
  media: MediaAssetDoc[];
  canPublish: boolean;
  onPreview: (p: { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }) => void;
}

export function PagesSection({
  pages,
  media,
  canPublish,
  busy,
  setBusy,
  onSuccess,
  onError,
  askConfirm,
  onPreview,
}: PagesSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [sections, setSections] = useState<CmsPageSection[]>([
    { sectionKey: 'hero', heading: '', subheading: '', body: '', bullets: [], ctaLabel: '', ctaHref: '', mediaUrl: '', order: 1 },
  ]);

  function loadPageIntoForm(p: CmsPageDoc) {
    setEditingId(p._id);
    setSlug(p.slug);
    setTitle(p.title);
    setSeoTitle(p.seoTitle || '');
    setSeoDescription(p.seoDescription || '');
    setStatus(p.status);
    setSections(
      p.sections.length > 0
        ? p.sections.map((s) => ({ ...s, bullets: s.bullets || [] }))
        : [{ sectionKey: 'main', heading: p.title, body: '', order: 1 }]
    );
  }

  function resetForm() {
    setEditingId(null);
    setSlug('');
    setTitle('');
    setSeoTitle('');
    setSeoDescription('');
    setStatus('draft');
    setSections([{ sectionKey: 'hero', heading: '', subheading: '', body: '', bullets: [], ctaLabel: '', ctaHref: '', mediaUrl: '', order: 1 }]);
  }

  async function savePage(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'published' && !canPublish) {
      onError('Publishing pages requires "Publish Authority". Save as draft instead.');
      return;
    }
    setBusy(true);
    try {
      const cleanSections = sections.map((s, idx) => ({
        sectionKey: s.sectionKey.trim() || `section-${idx + 1}`,
        heading: s.heading.trim(),
        subheading: s.subheading?.trim() || '',
        body: s.body?.trim() || '',
        bullets: (s.bullets || []).map((b) => b.trim()).filter(Boolean),
        ctaLabel: s.ctaLabel?.trim() || '',
        ctaHref: s.ctaHref?.trim() || '',
        mediaUrl: s.mediaUrl?.trim() || '',
        order: Number(s.order) || idx + 1,
      }));
      const payload = { slug: slug.trim(), title: title.trim(), seoTitle, seoDescription, status, sections: cleanSections };
      if (editingId) {
        await apiFetch(`/api/v1/admin/cms/pages/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        await onSuccess(`Updated page "/${slug}".`);
      } else {
        await apiFetch('/api/v1/admin/cms/pages', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await onSuccess(`Created page "/${slug}".`);
      }
      resetForm();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Failed to save CMS page.');
    } finally {
      setBusy(false);
    }
  }

  async function previewPage(pageSlug: string) {
    setBusy(true);
    try {
      const res = await apiFetch<{ page: CmsPageDoc }>(`/api/v1/public/pages/${pageSlug}?preview=true`);
      onPreview({
        title: res.page.title,
        subtitle: `Slug: /${res.page.slug} • Status: ${res.page.status}`,
        sections: (res.page.sections || []).map((s) => ({
          heading: `${s.heading} (${s.sectionKey})`,
          body: [s.subheading, s.body, ...(s.bullets || []).map((b) => `• ${b}`)].filter(Boolean).join('\n'),
        })),
      });
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to load preview.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Corporate Pages ({pages.length})</h2>
        <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
          {pages.map((p) => (
            <div key={p._id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{p.title}</p>
                  <p className="font-mono text-[11px] text-slate-500">/{p.slug} &bull; {p.sections.length} sections</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                    p.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {p.status}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => loadPageIntoForm(p)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => previewPage(p.slug)}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Eye className="h-3 w-3" aria-hidden="true" />
                  Preview
                </button>
                <QuickPublishButton
                  status={p.status}
                  canPublish={canPublish}
                  busy={busy}
                  onToggle={async (nextStatus) => {
                    setBusy(true);
                    try {
                      await apiFetch(`/api/v1/admin/cms/pages/${p._id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: nextStatus }),
                      });
                      await onSuccess(
                        nextStatus === 'published' ? `Published page "/${p.slug}".` : `Unpublished page "/${p.slug}".`
                      );
                    } catch (err) {
                      onError(err instanceof ApiClientError ? err.message : 'Unable to update page status.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    askConfirm({
                      title: 'Delete CMS Page?',
                      description: `Delete page "${p.title}" (/${p.slug})?`,
                      confirmLabel: 'Delete Page',
                      tone: 'danger',
                      action: async () => {
                        await apiFetch(`/api/v1/admin/cms/pages/${p._id}`, { method: 'DELETE' });
                        if (editingId === p._id) resetForm();
                        await onSuccess(`Deleted page "/${p.slug}".`);
                      },
                    })
                  }
                  className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? `Edit Page: /${slug}` : 'Create Custom Page'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 underline">
              New Page Instead
            </button>
          )}
        </div>

        <form onSubmit={savePage} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Page Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              type="text"
              required
              placeholder="Slug (e.g., about, home)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              placeholder="SEO Title"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
            <input
              type="text"
              placeholder="SEO Meta Description"
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-800">Page Sections ({sections.length})</p>
              <button
                type="button"
                onClick={() =>
                  setSections((prev) => [
                    ...prev,
                    {
                      sectionKey: `section-${prev.length + 1}`,
                      heading: '',
                      subheading: '',
                      body: '',
                      bullets: [],
                      order: prev.length + 1,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
              >
                <Plus className="h-3 w-3" /> Add Section
              </button>
            </div>

            {sections.map((sec, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="Section Key"
                    value={sec.sectionKey}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, sectionKey: e.target.value } : item))
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Section Heading"
                    value={sec.heading}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, heading: e.target.value } : item))
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 sm:col-span-2"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Subheading (optional)"
                  value={sec.subheading || ''}
                  onChange={(e) =>
                    setSections((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, subheading: e.target.value } : item))
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <textarea
                  rows={2}
                  placeholder="Section body text..."
                  value={sec.body || ''}
                  onChange={(e) =>
                    setSections((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, body: e.target.value } : item))
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <textarea
                  rows={2}
                  placeholder="Bullet points (one per line)"
                  value={(sec.bullets || []).join('\n')}
                  onChange={(e) =>
                    setSections((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, bullets: e.target.value.split('\n') } : item
                      )
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="CTA Label"
                    value={sec.ctaLabel || ''}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, ctaLabel: e.target.value } : item))
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    placeholder="CTA Href"
                    value={sec.ctaHref || ''}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, ctaHref: e.target.value } : item))
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Order"
                    value={sec.order}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, order: Number(e.target.value) } : item))
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                </div>
                <MediaUrlInput
                  label="Section Media URL"
                  value={sec.mediaUrl || ''}
                  onChange={(val) =>
                    setSections((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, mediaUrl: val } : item))
                    )
                  }
                  media={media}
                />
                {sections.length > 1 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSections((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-600 hover:underline font-semibold"
                    >
                      Remove Section
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <select
              aria-label="Page publish status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5"
            >
              <option value="draft">Draft</option>
              <option value="published" disabled={!canPublish}>
                Published{!canPublish ? ' (Requires Publish Authority)' : ''}
              </option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {editingId ? 'Save Page Changes' : '+ Create Page'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

// ---------------- 3. SERVICES / PRODUCTS ----------------
export function ServicesSection({
  services,
  media,
  canPublish,
  busy,
  setBusy,
  onSuccess,
  onError,
  askConfirm,
}: CmsSectionCommonProps & { services: ServiceDoc[]; media: MediaAssetDoc[]; canPublish: boolean }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('K-12 EdTech Platform');
  const [shortSummary, setShortSummary] = useState('');
  const [description, setDescription] = useState('');
  const [features, setFeatures] = useState('');
  const [pricingLabel, setPricingLabel] = useState('[Placeholder: Contact for Pricing]');
  const [ctaLabel, setCtaLabel] = useState('Request Institutional Pilot');
  const [ctaHref, setCtaHref] = useState('/contact');
  const [mediaUrl, setMediaUrl] = useState('');
  const [featured, setFeatured] = useState(false);
  const [order, setOrder] = useState(1);
  const [status, setStatus] = useState<'draft' | 'published'>('draft');

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setCategory('K-12 EdTech Platform');
    setShortSummary('');
    setDescription('');
    setFeatures('');
    setPricingLabel('[Placeholder: Contact for Pricing]');
    setCtaLabel('Request Institutional Pilot');
    setCtaHref('/contact');
    setMediaUrl('');
    setFeatured(false);
    setOrder(services.length + 1);
    setStatus('draft');
  }

  async function saveService(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'published' && !canPublish) {
      onError('Publishing services requires "Publish Authority". Save as draft instead.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        slug: slug.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        title: title.trim(),
        category: category.trim(),
        shortSummary: shortSummary.trim(),
        description: description.trim(),
        features: features.split('\n').map((l) => l.trim()).filter(Boolean),
        pricingLabel: pricingLabel.trim(),
        ctaLabel: ctaLabel.trim(),
        ctaHref: ctaHref.trim(),
        mediaUrl: mediaUrl.trim(),
        featured,
        order: Number(order) || 0,
        status,
      };
      if (editingId) {
        await apiFetch(`/api/v1/admin/cms/services/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        await onSuccess('Updated service / product offering.');
      } else {
        await apiFetch('/api/v1/admin/cms/services', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await onSuccess('Created service / product offering.');
      }
      resetForm();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to save service.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Service / Product' : 'Add Service / Product'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 underline">
              Cancel Edit
            </button>
          )}
        </div>
        <form onSubmit={saveService} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="text" required placeholder="Service / Product Title" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <input type="text" placeholder="Slug" value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 font-mono" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="text" required placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <input type="text" placeholder="Pricing Label" value={pricingLabel} onChange={(e) => setPricingLabel(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <input type="text" required placeholder="Short Summary" value={shortSummary} onChange={(e) => setShortSummary(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          <textarea rows={3} required placeholder="Full description..." value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          <textarea rows={3} placeholder="Key features (one per line)" value={features} onChange={(e) => setFeatures(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          <MediaUrlInput label="Service Media" value={mediaUrl} onChange={setMediaUrl} media={media} />
          <div className="grid grid-cols-3 gap-2">
            <input type="text" placeholder="CTA Label" value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-1.5" />
            <input type="text" placeholder="CTA Href" value={ctaHref} onChange={(e) => setCtaHref(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-1.5" />
            <input type="number" min={0} placeholder="Order" value={order} onChange={(e) => setOrder(Number(e.target.value))} className="rounded-xl border border-slate-300 px-3 py-1.5" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
                Featured
              </label>
              <select aria-label="Service status" value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5">
                <option value="draft">Draft</option>
                <option value="published" disabled={!canPublish}>Published</option>
              </select>
            </div>
            <button type="submit" disabled={busy} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {editingId ? 'Save Changes' : '+ Add Service'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Catalogued Services ({services.length})</h2>
        <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
          {services.map((svc) => (
            <div key={svc._id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{svc.title}</p>
                  <p className="text-slate-500">{svc.category} &bull; {svc.pricingLabel}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${svc.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {svc.status}
                </span>
              </div>
              <p className="text-slate-600">{svc.shortSummary}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(svc._id);
                    setTitle(svc.title);
                    setSlug(svc.slug);
                    setCategory(svc.category);
                    setShortSummary(svc.shortSummary);
                    setDescription(svc.description);
                    setFeatures((svc.features || []).join('\n'));
                    setPricingLabel(svc.pricingLabel);
                    setCtaLabel(svc.ctaLabel);
                    setCtaHref(svc.ctaHref);
                    setMediaUrl(svc.mediaUrl || '');
                    setFeatured(svc.featured);
                    setOrder(svc.order);
                    setStatus(svc.status);
                  }}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                >
                  Edit
                </button>
                <QuickPublishButton
                  status={svc.status}
                  canPublish={canPublish}
                  busy={busy}
                  onToggle={async (nextStatus) => {
                    setBusy(true);
                    try {
                      await apiFetch(`/api/v1/admin/cms/services/${svc._id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: nextStatus }),
                      });
                      await onSuccess(
                        nextStatus === 'published' ? `Published "${svc.title}".` : `Moved "${svc.title}" to draft.`
                      );
                    } catch (err) {
                      onError(err instanceof ApiClientError ? err.message : 'Unable to update service status.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    askConfirm({
                      title: 'Delete Service Offering?',
                      description: `Delete "${svc.title}" from the Services catalog?`,
                      confirmLabel: 'Delete Service',
                      tone: 'danger',
                      action: async () => {
                        await apiFetch(`/api/v1/admin/cms/services/${svc._id}`, { method: 'DELETE' });
                        await onSuccess('Deleted service offering.');
                      },
                    })
                  }
                  className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ---------------- 4. BLOG / INSIGHTS ----------------
export function BlogSection({
  posts,
  media,
  canPublish,
  busy,
  setBusy,
  onSuccess,
  onError,
  askConfirm,
  onPreview,
}: CmsSectionCommonProps & {
  posts: BlogPostDoc[];
  media: MediaAssetDoc[];
  canPublish: boolean;
  onPreview: (p: { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('Education Insights');
  const [tags, setTags] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [coverMediaUrl, setCoverMediaUrl] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [search, setSearch] = useState('');

  const visiblePosts = useMemo(() => {
    if (!search.trim()) return posts;
    const q = search.toLowerCase();
    return posts.filter(
      (p) => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [posts, search]);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setCategory('Education Insights');
    setTags('');
    setExcerpt('');
    setBodyText('');
    setCoverMediaUrl('');
    setAuthorName('');
    setStatus('draft');
  }

  async function savePost(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'published' && !canPublish) {
      onError('Publishing articles requires "Publish Authority". Save as draft instead.');
      return;
    }
    const paragraphs = bodyText.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    if (paragraphs.length === 0) {
      onError('Please write at least one paragraph for the article body.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        slug: slug.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        title: title.trim(),
        category: category.trim(),
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        excerpt: excerpt.trim(),
        bodyParagraphs: paragraphs,
        coverMediaUrl: coverMediaUrl.trim(),
        authorName: authorName.trim(),
        status,
      };
      if (editingId) {
        await apiFetch(`/api/v1/admin/cms/blog/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        await onSuccess('Updated blog article cleanly.');
      } else {
        await apiFetch('/api/v1/admin/cms/blog', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await onSuccess('Created blog article cleanly.');
      }
      resetForm();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to save blog article.');
    } finally {
      setBusy(false);
    }
  }

  async function previewPost(postSlug: string) {
    setBusy(true);
    try {
      const res = await apiFetch<{ post: BlogPostDoc }>(`/api/v1/public/blog/${postSlug}?preview=true`);
      onPreview({
        title: res.post.title,
        subtitle: `By ${res.post.authorName} • ${res.post.category} • ${res.post.status}`,
        sections: [{ heading: res.post.excerpt, body: res.post.bodyParagraphs.join('\n\n') }],
      });
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to load article preview.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Insight / Article' : 'Publish New Article'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 underline">
              Cancel Edit
            </button>
          )}
        </div>
        <form onSubmit={savePost} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="text" required placeholder="Article Title" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <input type="text" placeholder="URL Slug" value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 font-mono" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input type="text" required placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <input type="text" required placeholder="Author Name" value={authorName} onChange={(e) => setAuthorName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <input type="text" placeholder="Tags (comma-separated)" value={tags} onChange={(e) => setTags(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <input type="text" required minLength={10} placeholder="Concise excerpt (min 10 chars)" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          <textarea rows={6} required placeholder="Article paragraphs (separate paragraphs with new lines)..." value={bodyText} onChange={(e) => setBodyText(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          <MediaUrlInput label="Cover Image URL" value={coverMediaUrl} onChange={setCoverMediaUrl} media={media} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select aria-label="Blog post status" value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5">
              <option value="draft">Draft</option>
              <option value="published" disabled={!canPublish}>Published</option>
            </select>
            <button type="submit" disabled={busy} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {editingId ? 'Save Article' : '+ Save Article'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Articles ({visiblePosts.length})</h2>
          <input
            type="search"
            placeholder="Search articles..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        {visiblePosts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            No blog articles created yet. Publish editorial articles and company announcements here.
          </p>
        ) : (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {visiblePosts.map((post) => (
              <div key={post._id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{post.title}</p>
                    <p className="text-slate-500">{post.category} &bull; {post.authorName}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${post.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {post.status}
                  </span>
                </div>
                <p className="text-slate-600">{post.excerpt}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(post._id);
                      setTitle(post.title);
                      setSlug(post.slug);
                      setCategory(post.category);
                      setTags((post.tags || []).join(', '));
                      setExcerpt(post.excerpt);
                      setBodyText((post.bodyParagraphs || []).join('\n\n'));
                      setCoverMediaUrl(post.coverMediaUrl || '');
                      setAuthorName(post.authorName);
                      setStatus(post.status);
                    }}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => previewPost(post.slug)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Eye className="h-3 w-3" /> Preview
                  </button>
                  <QuickPublishButton
                    status={post.status}
                    canPublish={canPublish}
                    busy={busy}
                    onToggle={async (nextStatus) => {
                      setBusy(true);
                      try {
                        await apiFetch(`/api/v1/admin/cms/blog/${post._id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: nextStatus }),
                        });
                        await onSuccess(
                          nextStatus === 'published' ? `Published "${post.title}".` : `Unpublished "${post.title}".`
                        );
                      } catch (err) {
                        onError(err instanceof ApiClientError ? err.message : 'Unable to update post status.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      askConfirm({
                        title: 'Delete Blog Article?',
                        description: `Permanently remove "${post.title}"?`,
                        confirmLabel: 'Delete Article',
                        tone: 'danger',
                        action: async () => {
                          await apiFetch(`/api/v1/admin/cms/blog/${post._id}`, { method: 'DELETE' });
                          await onSuccess('Deleted blog article.');
                        },
                      })
                    }
                    className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------- 5. CLIENTS & PARTNERS ----------------
export function ClientsSection({
  clients,
  media,
  canPublish,
  busy,
  setBusy,
  onSuccess,
  onError,
  askConfirm,
}: CmsSectionCommonProps & { clients: ClientPartnerDoc[]; media: MediaAssetDoc[]; canPublish: boolean }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [relationshipType, setRelationshipType] = useState<'client' | 'partner'>('client');
  const [industry, setIndustry] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [order, setOrder] = useState(0);
  const [status, setStatus] = useState<'draft' | 'published'>('draft');

  function resetForm() {
    setEditingId(null);
    setName('');
    setRelationshipType('client');
    setIndustry('');
    setLogoUrl('');
    setSummary('');
    setWebsiteUrl('');
    setOrder(0);
    setStatus('draft');
  }

  async function saveClient(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'published' && !canPublish) {
      onError('Publishing clients/partners requires "Publish Authority". Save as draft instead.');
      return;
    }
    setBusy(true);
    try {
      const payload = { name, relationshipType, industry, logoUrl, summary, websiteUrl, order: Number(order) || 0, status };
      if (editingId) {
        await apiFetch(`/api/v1/admin/cms/clients/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        await onSuccess('Updated client / partner entry.');
      } else {
        await apiFetch('/api/v1/admin/cms/clients', { method: 'POST', body: JSON.stringify(payload) });
        await onSuccess('Added client / partner entry.');
      }
      resetForm();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to save client/partner.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Client / Partner' : 'Add Verified Client / Partner'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 underline">Cancel Edit</button>
          )}
        </div>
        <form onSubmit={saveClient} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="text" required placeholder="Organization Name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <select aria-label="Relationship type" value={relationshipType} onChange={(e) => setRelationshipType(e.target.value as 'client' | 'partner')} className="rounded-xl border border-slate-300 bg-white px-3 py-2">
              <option value="client">Client Institution</option>
              <option value="partner">Strategic Partner</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="text" placeholder="Sector / Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <input type="text" placeholder="Website URL" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <MediaUrlInput label="Logo URL" value={logoUrl} onChange={setLogoUrl} media={media} />
          <textarea rows={3} required placeholder="Partnership summary / verified collaboration note..." value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <input type="number" min={0} value={order} onChange={(e) => setOrder(Number(e.target.value))} className="w-20 rounded-xl border border-slate-300 px-2.5 py-1.5" />
              <select aria-label="Client publish status" value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5">
                <option value="draft">Draft</option>
                <option value="published" disabled={!canPublish}>Published</option>
              </select>
            </div>
            <button type="submit" disabled={busy} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {editingId ? 'Save Changes' : '+ Add Entry'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Clients &amp; Partners ({clients.length})</h2>
        {clients.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            No client logos or partner profiles published yet. Add verified organizations only after written approval.
          </p>
        ) : (
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {clients.map((c) => (
              <div key={c._id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900">{c.name}</p>
                    <p className="capitalize text-slate-500">{c.relationshipType}{c.industry ? ` • ${c.industry}` : ''}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${c.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{c.status}</span>
                </div>
                <p className="text-slate-600">{c.summary}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(c._id);
                      setName(c.name);
                      setRelationshipType(c.relationshipType);
                      setIndustry(c.industry || '');
                      setLogoUrl(c.logoUrl || '');
                      setSummary(c.summary);
                      setWebsiteUrl(c.websiteUrl || '');
                      setOrder(c.order);
                      setStatus(c.status);
                    }}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      askConfirm({
                        title: 'Delete Client / Partner?',
                        description: `Remove "${c.name}"?`,
                        confirmLabel: 'Delete Entry',
                        tone: 'danger',
                        action: async () => {
                          await apiFetch(`/api/v1/admin/cms/clients/${c._id}`, { method: 'DELETE' });
                          await onSuccess('Deleted client/partner entry.');
                        },
                      })
                    }
                    className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------- 6. TESTIMONIALS ----------------
export function TestimonialsSection({
  testimonials,
  media,
  canPublish,
  busy,
  setBusy,
  onSuccess,
  onError,
  askConfirm,
}: CmsSectionCommonProps & { testimonials: TestimonialDoc[]; media: MediaAssetDoc[]; canPublish: boolean }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [authorRole, setAuthorRole] = useState('');
  const [organization, setOrganization] = useState('');
  const [quote, setQuote] = useState('');
  const [rating, setRating] = useState(5);
  const [relatedService, setRelatedService] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [featured, setFeatured] = useState(false);
  const [status, setStatus] = useState<'draft' | 'published'>('draft');

  function resetForm() {
    setEditingId(null);
    setAuthorName('');
    setAuthorRole('');
    setOrganization('');
    setQuote('');
    setRating(5);
    setRelatedService('');
    setAvatarUrl('');
    setFeatured(false);
    setStatus('draft');
  }

  async function saveTestimonial(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'published' && !canPublish) {
      onError('Publishing testimonials requires "Publish Authority". Save as draft instead.');
      return;
    }
    setBusy(true);
    try {
      const payload = { authorName, authorRole, organization, quote, rating: Number(rating), relatedService, avatarUrl, featured, status };
      if (editingId) {
        await apiFetch(`/api/v1/admin/cms/testimonials/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        await onSuccess('Updated testimonial.');
      } else {
        await apiFetch('/api/v1/admin/cms/testimonials', { method: 'POST', body: JSON.stringify(payload) });
        await onSuccess('Added verified testimonial.');
      }
      resetForm();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to save testimonial.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Testimonial' : 'Add Verified Testimonial'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 underline">Cancel Edit</button>
          )}
        </div>
        <form onSubmit={saveTestimonial} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input type="text" required placeholder="Author Name" value={authorName} onChange={(e) => setAuthorName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <input type="text" required placeholder="Role / Title" value={authorRole} onChange={(e) => setAuthorRole(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <input type="text" required placeholder="School / Organization" value={organization} onChange={(e) => setOrganization(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <textarea rows={3} required minLength={10} placeholder="Verified customer quote (min 10 chars)..." value={quote} onChange={(e) => setQuote(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="text" placeholder="Related Service (optional)" value={relatedService} onChange={(e) => setRelatedService(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <select aria-label="Rating" value={rating} onChange={(e) => setRating(Number(e.target.value))} className="rounded-xl border border-slate-300 bg-white px-3 py-2">
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>{r} / 5 Stars</option>
              ))}
            </select>
          </div>
          <MediaUrlInput label="Avatar URL (optional)" value={avatarUrl} onChange={setAvatarUrl} media={media} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
                Featured
              </label>
              <select aria-label="Testimonial status" value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5">
                <option value="draft">Draft</option>
                <option value="published" disabled={!canPublish}>Published</option>
              </select>
            </div>
            <button type="submit" disabled={busy} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {editingId ? 'Save Changes' : '+ Save Testimonial'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Testimonials ({testimonials.length})</h2>
        {testimonials.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            No customer testimonials published yet. Add verified reviews only from real pilot or client feedback.
          </p>
        ) : (
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {testimonials.map((t) => (
              <div key={t._id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900">{t.authorName}</p>
                    <p className="text-slate-500">{t.authorRole} &bull; {t.organization} &bull; {t.rating}/5</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${t.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{t.status}</span>
                </div>
                <p className="italic text-slate-700">&ldquo;{t.quote}&rdquo;</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(t._id);
                      setAuthorName(t.authorName);
                      setAuthorRole(t.authorRole);
                      setOrganization(t.organization);
                      setQuote(t.quote);
                      setRating(t.rating);
                      setRelatedService(t.relatedService || '');
                      setAvatarUrl(t.avatarUrl || '');
                      setFeatured(t.featured);
                      setStatus(t.status);
                    }}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      askConfirm({
                        title: 'Delete Testimonial?',
                        description: `Delete quote by ${t.authorName}?`,
                        confirmLabel: 'Delete Testimonial',
                        tone: 'danger',
                        action: async () => {
                          await apiFetch(`/api/v1/admin/cms/testimonials/${t._id}`, { method: 'DELETE' });
                          await onSuccess('Deleted testimonial.');
                        },
                      })
                    }
                    className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------- 7. FAQS ----------------
export function FaqsSection({
  faqs,
  canPublish,
  busy,
  setBusy,
  onSuccess,
  onError,
  askConfirm,
}: CmsSectionCommonProps & { faqs: FaqDoc[]; canPublish: boolean }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState('General');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [order, setOrder] = useState(1);
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [filterCat, setFilterCat] = useState('all');

  const categories = useMemo(() => Array.from(new Set(faqs.map((f) => f.category))), [faqs]);
  const visibleFaqs = useMemo(
    () => (filterCat === 'all' ? faqs : faqs.filter((f) => f.category === filterCat)),
    [faqs, filterCat]
  );

  function resetForm() {
    setEditingId(null);
    setCategory('General');
    setQuestion('');
    setAnswer('');
    setOrder(faqs.length + 1);
    setStatus('draft');
  }

  async function saveFaq(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'published' && !canPublish) {
      onError('Publishing FAQs requires "Publish Authority". Save as draft instead.');
      return;
    }
    setBusy(true);
    try {
      const payload = { category, question, answer, order: Number(order) || 0, status };
      if (editingId) {
        await apiFetch(`/api/v1/admin/cms/faqs/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        await onSuccess('Updated FAQ entry.');
      } else {
        await apiFetch('/api/v1/admin/cms/faqs', { method: 'POST', body: JSON.stringify(payload) });
        await onSuccess('Added FAQ entry.');
      }
      resetForm();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to save FAQ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">{editingId ? 'Edit FAQ' : 'Add FAQ Item'}</h2>
          {editingId && <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 underline">Cancel Edit</button>}
        </div>
        <form onSubmit={saveFaq} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <input type="text" required placeholder="Category (e.g., Platform, Safety)" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
            <input type="number" min={0} placeholder="Order" value={order} onChange={(e) => setOrder(Number(e.target.value))} className="rounded-xl border border-slate-300 px-3 py-2" />
          </div>
          <input type="text" required minLength={5} placeholder="Question" value={question} onChange={(e) => setQuestion(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          <textarea rows={4} required minLength={5} placeholder="Clear factual answer..." value={answer} onChange={(e) => setAnswer(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          <div className="flex items-center justify-between gap-2">
            <select aria-label="FAQ status" value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5">
              <option value="draft">Draft</option>
              <option value="published" disabled={!canPublish}>Published</option>
            </select>
            <button type="submit" disabled={busy} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {editingId ? 'Save FAQ' : '+ Save FAQ'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">FAQs ({visibleFaqs.length})</h2>
          <select aria-label="Filter FAQ category" value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs">
            <option value="all">All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
          {visibleFaqs.map((faq) => (
            <div key={faq._id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-indigo-700">{faq.category}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${faq.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{faq.status}</span>
              </div>
              <p className="font-bold text-slate-900">{faq.question}</p>
              <p className="text-slate-600">{faq.answer}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(faq._id);
                    setCategory(faq.category);
                    setQuestion(faq.question);
                    setAnswer(faq.answer);
                    setOrder(faq.order);
                    setStatus(faq.status);
                  }}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    askConfirm({
                      title: 'Delete FAQ?',
                      description: `Delete "${faq.question}"?`,
                      confirmLabel: 'Delete FAQ',
                      tone: 'danger',
                      action: async () => {
                        await apiFetch(`/api/v1/admin/cms/faqs/${faq._id}`, { method: 'DELETE' });
                        await onSuccess('Deleted FAQ item.');
                      },
                    })
                  }
                  className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ---------------- 8. LEGAL POLICIES ----------------
export function LegalSection({
  legalDocs,
  canPublish,
  busy,
  setBusy,
  onSuccess,
  onError,
  onPreview,
}: Omit<CmsSectionCommonProps, 'askConfirm'> & {
  legalDocs: LegalDoc[];
  canPublish: boolean;
  onPreview: (p: { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }) => void;
}) {
  const [selectedType, setSelectedType] = useState<'privacy' | 'terms'>('privacy');
  const activeDoc = legalDocs.find((d) => d.docType === selectedType) || null;

  const [title, setTitle] = useState(activeDoc?.title || '');
  const [version, setVersion] = useState(activeDoc?.version || 'draft-pending-review');
  const [sections, setSections] = useState<Array<{ heading: string; body: string }>>(activeDoc?.sections || []);
  const [status, setStatus] = useState<'draft' | 'published'>(activeDoc?.status || 'draft');

  useEffect(() => {
    if (!activeDoc) return;
    setTitle(activeDoc.title);
    setVersion(activeDoc.version);
    setSections(activeDoc.sections || []);
    setStatus(activeDoc.status);
  }, [activeDoc]);

  async function saveLegal(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'published' && !canPublish) {
      onError('Publishing legal documents requires "Publish Authority". Keep as draft or request Platform Admin approval.');
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/v1/admin/cms/legal/${selectedType}`, {
        method: 'PATCH',
        body: JSON.stringify({ title, version, sections, status }),
      });
      await onSuccess(`Updated ${selectedType === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}.`);
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to save legal document.');
    } finally {
      setBusy(false);
    }
  }

  async function previewLegal() {
    setBusy(true);
    try {
      const res = await apiFetch<{ document: LegalDoc }>(`/api/v1/public/legal/${selectedType}?preview=true`);
      onPreview({
        title: res.document.title,
        subtitle: `Document: ${res.document.docType.toUpperCase()} • Version: ${res.document.version} • Status: ${res.document.status}`,
        sections: res.document.sections,
      });
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to preview legal document.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">Privacy Policy &amp; Terms of Service</h2>
          <p className="text-xs text-slate-500">
            Unpublished drafts remain hidden from public visitors until reviewed and explicitly published.
          </p>
        </div>
        <div className="flex gap-2">
          {(['privacy', 'terms'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedType(t)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedType === t ? 'bg-slate-900 text-white' : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
            </button>
          ))}
        </div>
      </div>

      {status === 'draft' && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            This policy is currently in <strong>Draft</strong> status and is not publicly visible until approved legal text is published.
          </span>
        </div>
      )}

      <form onSubmit={saveLegal} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input type="text" required placeholder="Document Title" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
          <input type="text" required placeholder="Version (e.g., v1.0-approved)" value={version} onChange={(e) => setVersion(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 font-mono" />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-bold text-slate-800">Policy Sections ({sections.length})</p>
            <button
              type="button"
              onClick={() => setSections((prev) => [...prev, { heading: 'New Clause', body: '' }])}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
            >
              <Plus className="h-3 w-3" /> Add Clause
            </button>
          </div>
          {sections.map((sec, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  required
                  placeholder="Section Heading"
                  value={sec.heading}
                  onChange={(e) =>
                    setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, heading: e.target.value } : s)))
                  }
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
                />
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSections((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                    aria-label="Remove clause"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                required
                placeholder="Policy text..."
                value={sec.body}
                onChange={(e) =>
                  setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, body: e.target.value } : s)))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <select aria-label="Legal status" value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5">
              <option value="draft">Draft (Hidden Publicly)</option>
              <option value="published" disabled={!canPublish}>
                Published{!canPublish ? ' (Requires Publish Authority)' : ''}
              </option>
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={previewLegal}
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Eye className="h-3.5 w-3.5" /> Authenticated Preview
            </button>
          </div>
          <button type="submit" disabled={busy} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
            Save Legal Policy
          </button>
        </div>
      </form>
    </section>
  );
}

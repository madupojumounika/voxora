'use client';

import React, { useMemo, useState } from 'react';
import { Copy, Image as ImageIcon, Trash2, Upload, Video } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import type { CmsSectionCommonProps, MediaAssetDoc } from './cmsTypes';

interface MediaManagerSectionProps extends CmsSectionCommonProps {
  media: MediaAssetDoc[];
}

export function MediaManagerSection({
  media,
  busy,
  setBusy,
  onSuccess,
  onError,
  askConfirm,
}: MediaManagerSectionProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'image' | 'banner' | 'video'>('image');
  const [altText, setAltText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAltText, setEditAltText] = useState('');
  const [editCategory, setEditCategory] = useState<'image' | 'banner' | 'video'>('image');
  const [editFile, setEditFile] = useState<File | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleMedia = useMemo(() => {
    return media.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          m.title.toLowerCase().includes(q) ||
          (m.altText || '').toLowerCase().includes(q) ||
          m.mimeType.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [media, categoryFilter, search]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      onError('Select an image (JPEG/PNG/WebP/SVG) or video (MP4/WebM) file first.');
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append('category', category);
      if (title.trim()) form.append('title', title.trim());
      if (altText.trim()) form.append('altText', altText.trim());
      form.append('file', file);

      await apiFetch('/api/v1/admin/cms/media', {
        method: 'POST',
        body: form,
      });

      setTitle('');
      setAltText('');
      setFile(null);
      setFileInputKey((k) => k + 1);
      await onSuccess('Uploaded media asset cleanly.');
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to upload media asset.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReplace(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setBusy(true);
    try {
      const form = new FormData();
      if (editTitle.trim()) form.append('title', editTitle.trim());
      form.append('altText', editAltText.trim());
      form.append('category', editCategory);
      if (editFile) form.append('file', editFile);

      await apiFetch(`/api/v1/admin/cms/media/${editingId}`, {
        method: 'PUT',
        body: form,
      });

      setEditingId(null);
      setEditFile(null);
      await onSuccess('Updated media asset cleanly.');
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to update media asset.');
    } finally {
      setBusy(false);
    }
  }

  function startEdit(asset: MediaAssetDoc) {
    setEditingId(asset._id);
    setEditTitle(asset.title);
    setEditAltText(asset.altText || '');
    setEditCategory(asset.category === 'document' ? 'image' : asset.category);
    setEditFile(null);
  }

  async function copyUrl(asset: MediaAssetDoc) {
    try {
      await navigator.clipboard.writeText(asset.publicUrl);
      setCopiedId(asset._id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onError(`Copy manually: ${asset.publicUrl}`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Upload Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Upload Public Website Media</h2>
          <p className="text-xs text-slate-500">
            Accepted formats: PNG, JPEG, WebP, safe SVG, MP4, WebM (max 15 MB). Stored in public CMS storage separate from private K-12 audio and applicant resumes.
          </p>
        </div>

        <form onSubmit={handleUpload} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            placeholder="Asset Title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          />
          <select
            aria-label="Media category"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'image' | 'banner' | 'video')}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <option value="image">Image</option>
            <option value="banner">Hero / Banner</option>
            <option value="video">Video</option>
          </select>
          <input
            type="text"
            placeholder="Alt Text (accessibility)"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          />
          <input
            key={fileInputKey}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
          />
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Upload Media Asset
            </button>
          </div>
        </form>
      </section>

      {/* Replace / Edit Drawer */}
      {editingId && (
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Replace Media File or Metadata</h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="text-xs font-semibold text-slate-600 underline"
            >
              Cancel
            </button>
          </div>
          <form onSubmit={handleReplace} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Title"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <select
              aria-label="Updated category"
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value as 'image' | 'banner' | 'video')}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="image">Image</option>
              <option value="banner">Banner</option>
              <option value="video">Video</option>
            </select>
            <input
              type="text"
              placeholder="Alt text"
              value={editAltText}
              onChange={(e) => setEditAltText(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm"
              onChange={(e) => setEditFile(e.target.files?.[0] || null)}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Save Replacement
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Gallery */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Media Library ({visibleMedia.length})</h2>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter media category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="all">All Categories</option>
              <option value="image">Images</option>
              <option value="banner">Banners</option>
              <option value="video">Videos</option>
            </select>
            <input
              type="search"
              placeholder="Search title or alt text..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {visibleMedia.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            No media assets uploaded yet. Upload images, banners, or videos above to reuse their URLs across pages, services, and blog articles.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleMedia.map((asset) => {
              const isVideo = asset.mimeType.startsWith('video/');
              return (
                <div
                  key={asset._id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/40 flex flex-col justify-between"
                >
                  <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden flex items-center justify-center">
                    {isVideo ? (
                      <video src={asset.publicUrl} controls className="w-full h-full object-cover" />
                    ) : (
                      <img
                        src={asset.publicUrl}
                        alt={asset.altText || asset.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                      {isVideo ? <Video className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                      {asset.category}
                    </span>
                  </div>

                  <div className="p-4 space-y-2 text-xs">
                    <p className="font-bold text-slate-900 truncate">{asset.title}</p>
                    <p className="text-slate-500 truncate">
                      {asset.mimeType} &bull; {Math.max(1, Math.round(asset.sizeBytes / 1024))} KB
                    </p>
                    <p className="font-mono text-[11px] text-slate-600 truncate bg-white border border-slate-200 rounded-lg px-2 py-1">
                      {asset.publicUrl}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => copyUrl(asset)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          {copiedId === asset._id ? 'Copied' : 'Copy URL'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(asset)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Replace
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          askConfirm({
                            title: 'Delete Media Asset?',
                            description: `Permanently delete "${asset.title}"? Any public page referencing ${asset.publicUrl} will lose this image.`,
                            confirmLabel: 'Delete Media',
                            tone: 'danger',
                            action: async () => {
                              await apiFetch(`/api/v1/admin/cms/media/${asset._id}`, { method: 'DELETE' });
                              await onSuccess('Deleted media asset cleanly.');
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

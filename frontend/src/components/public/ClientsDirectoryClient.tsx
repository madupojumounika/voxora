'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Building2, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import type { ClientPartnerDoc } from '@/components/admin/cms/cmsTypes';
import { apiFetch, ApiClientError } from '@/lib/api';
import { SafeCmsImage } from './CmsHelpers';

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

export function ClientsDirectoryClient({
  initialItems,
  serverOffline = false,
}: {
  initialItems: ClientPartnerDoc[];
  serverOffline?: boolean;
}) {
  const [items, setItems] = useState<ClientPartnerDoc[]>(initialItems);
  const [loading, setLoading] = useState(serverOffline);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'client' | 'partner'>('all');

  async function reloadItems() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: ClientPartnerDoc[] }>('/api/v1/public/clients');
      setItems(res.items || []);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load clients & partners right now.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (serverOffline) reloadItems();
  }, [serverOffline]);

  const visible = useMemo(() => {
    if (filterType === 'all') return items;
    return items.filter((item) => item.relationshipType === filterType);
  }, [items, filterType]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Organizations' },
            { id: 'client', label: 'Clients' },
            { id: 'partner', label: 'Strategic Partners' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilterType(opt.id as 'all' | 'client' | 'partner')}
              className={`px-3.5 py-1.5 rounded-xl font-semibold transition ${
                filterType === opt.id
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span className="text-slate-500 font-medium">{visible.length} verified record{visible.length === 1 ? '' : 's'}</span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-3xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="rounded-3xl border border-rose-200 bg-rose-50 p-6 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-800">
          <span className="inline-flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={reloadItems}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 font-semibold text-white hover:bg-rose-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
          <Building2 className="h-8 w-8 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-navy-900">No verified client logos or partner profiles published yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Tavlori displays only approved client and strategic partner profiles published through our Admin CMS.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((item) => (
            <article key={item._id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                {item.logoUrl && (
                  <div className="h-12 flex items-center">
                    <SafeCmsImage
                      src={item.logoUrl}
                      alt={`${item.name} logo`}
                      className="h-10 w-auto object-contain"
                    />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-indigoStudio-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-indigoStudio-700">
                    {item.relationshipType}
                  </span>
                  {item.industry && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {item.industry}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-navy-900">{item.name}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
              </div>
              {isSafeHttpUrl(item.websiteUrl) && (
                <a
                  href={item.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigoStudio-700 hover:underline pt-2 border-t border-slate-100"
                >
                  Visit Website <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import type { ServiceDoc } from '@/components/admin/cms/cmsTypes';
import { apiFetch, ApiClientError } from '@/lib/api';
import { SafeCmsImage } from './CmsHelpers';
import { isPlaceholderValue } from '@/lib/publicCms';

export function ServicesCatalogClient({
  initialServices,
  categories: initialCategories,
  serverOffline = false,
}: {
  initialServices: ServiceDoc[];
  categories: string[];
  serverOffline?: boolean;
}) {
  const [services, setServices] = useState<ServiceDoc[]>(initialServices);
  const [categories, setCategories] = useState<string[]>(initialCategories);
  const [loading, setLoading] = useState(serverOffline);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [search, setSearch] = useState('');

  async function reloadServices() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ services: ServiceDoc[]; categories: string[] }>('/api/v1/public/services');
      setServices(res.services || []);
      setCategories(res.categories || []);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load services right now.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (serverOffline) {
      reloadServices();
    }
  }, [serverOffline]);

  const filtered = useMemo(() => {
    return services.filter((svc) => {
      if (selectedCategory !== 'all' && svc.category !== selectedCategory) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          svc.title.toLowerCase().includes(q) ||
          svc.shortSummary.toLowerCase().includes(q) ||
          svc.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [services, selectedCategory, search]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-navy-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Offerings
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                selectedCategory === cat
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:flex-initial">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search services"
            placeholder="Search services or products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigoStudio-600"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-56 rounded-3xl border border-slate-200 bg-white animate-pulse" />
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
            onClick={reloadServices}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 font-semibold text-white hover:bg-rose-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
          <p className="text-sm font-bold text-navy-900">No published services match this filter</p>
          <p className="text-xs text-slate-500">
            Only published CMS service offerings appear here. Reset filters or reach out to our team with custom requirements.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((svc) => (
            <article
              key={svc._id}
              className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12"
            >
              <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto bg-slate-100">
                <SafeCmsImage
                  src={svc.mediaUrl}
                  fallbackSrc="/images/service-voxora-studio.jpg"
                  alt={svc.title}
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-indigoStudio-50 px-3 py-1 text-xs font-semibold text-indigoStudio-700">
                      {svc.category}
                    </span>
                    {svc.featured && (
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        Flagship Solution
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-navy-900">{svc.title}</h2>
                  <p className="text-sm font-medium text-slate-700">{svc.shortSummary}</p>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{svc.description}</p>
                  {svc.features && svc.features.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-xs text-slate-700">
                      {svc.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                  <span className="text-xs font-semibold text-slate-600">
                    {isPlaceholderValue(svc.pricingLabel)
                      ? 'Contact Tavlori for institutional pricing'
                      : svc.pricingLabel}
                  </span>
                  <div className="flex gap-2">
                    <Link
                      href={svc.ctaHref || '/contact'}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigoStudio-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigoStudio-700 transition"
                    >
                      {svc.ctaLabel || 'Learn More'} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/contact"
                      className="inline-flex items-center rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50 transition"
                    >
                      Enquire
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

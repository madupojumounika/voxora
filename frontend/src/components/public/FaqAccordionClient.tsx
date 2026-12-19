'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, HelpCircle, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import type { FaqDoc } from '@/components/admin/cms/cmsTypes';
import { apiFetch, ApiClientError } from '@/lib/api';
import { isPlaceholderValue } from '@/lib/publicCms';

export function FaqAccordionClient({
  initialFaqs,
  serverOffline = false,
}: {
  initialFaqs: FaqDoc[];
  serverOffline?: boolean;
}) {
  const [faqs, setFaqs] = useState<FaqDoc[]>(initialFaqs);
  const [loading, setLoading] = useState(serverOffline);
  const [error, setError] = useState<string | null>(null);

  async function reloadFaqs() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ faqs: FaqDoc[] }>('/api/v1/public/faqs');
      setFaqs(res.faqs || []);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load FAQs right now.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (serverOffline) reloadFaqs();
  }, [serverOffline]);

  const realFaqs = useMemo(
    () => faqs.filter((f) => !isPlaceholderValue(f.question) && !isPlaceholderValue(f.answer)),
    [faqs]
  );

  const categories = useMemo(
    () => Array.from(new Set(realFaqs.map((f) => f.category))),
    [realFaqs]
  );

  const [selectedCat, setSelectedCat] = useState('all');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(realFaqs[0]?._id || null);

  const visible = useMemo(() => {
    return realFaqs.filter((faq) => {
      if (selectedCat !== 'all' && faq.category !== selectedCat) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return faq.question.toLowerCase().includes(q) || faq.answer.toLowerCase().includes(q);
      }
      return true;
    });
  }, [realFaqs, selectedCat, search]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              selectedCat === 'all' ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                selectedCat === cat ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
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
            aria-label="Search FAQs"
            placeholder="Search questions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigoStudio-600"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl border border-slate-200 bg-white animate-pulse" />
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
            onClick={reloadFaqs}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 font-semibold text-white hover:bg-rose-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
          <HelpCircle className="h-8 w-8 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-navy-900">No published FAQs match your query</p>
          <p className="text-xs text-slate-500">
            Reset filters or ask your question directly on our Contact Us page.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((faq) => {
            const isOpen = openId === faq._id;
            return (
              <div key={faq._id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : faq._id)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigoStudio-700 block mb-0.5">
                      {faq.category}
                    </span>
                    <span className="font-semibold text-sm sm:text-base text-navy-900">{faq.question}</span>
                  </div>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 pt-3 border-t border-slate-100 text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

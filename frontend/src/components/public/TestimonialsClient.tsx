'use client';

import React, { useEffect, useState } from 'react';
import { MessageSquareQuote, RefreshCw, ShieldAlert, Star } from 'lucide-react';
import type { TestimonialDoc } from '@/components/admin/cms/cmsTypes';
import { apiFetch, ApiClientError } from '@/lib/api';
import { SafeCmsImage } from './CmsHelpers';

export function TestimonialsClient({
  initialTestimonials,
  serverOffline = false,
}: {
  initialTestimonials: TestimonialDoc[];
  serverOffline?: boolean;
}) {
  const [testimonials, setTestimonials] = useState<TestimonialDoc[]>(initialTestimonials);
  const [loading, setLoading] = useState(serverOffline);
  const [error, setError] = useState<string | null>(null);

  async function reloadTestimonials() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ testimonials: TestimonialDoc[] }>('/api/v1/public/testimonials');
      setTestimonials(res.testimonials || []);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to load testimonials right now.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (serverOffline) {
      reloadTestimonials();
    }
  }, [serverOffline]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-52 rounded-3xl border border-slate-200 bg-white animate-pulse p-6" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-3xl border border-rose-200 bg-rose-50 p-6 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-800">
        <span className="inline-flex items-center gap-2 font-medium">
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </span>
        <button
          type="button"
          onClick={reloadTestimonials}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 font-semibold text-white hover:bg-rose-800"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
        </button>
      </div>
    );
  }

  if (testimonials.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
        <MessageSquareQuote className="h-8 w-8 text-slate-400 mx-auto" aria-hidden="true" />
        <p className="text-sm font-bold text-navy-900">No verified testimonials published yet</p>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Only approved testimonials from verified educators, schools, and partners are published here through our CMS.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {testimonials.map((t) => (
        <blockquote
          key={t._id}
          className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs flex flex-col justify-between space-y-5"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-1 text-amber-500" aria-label={`Rated ${t.rating} out of 5`}>
              {Array.from({ length: Math.min(5, Math.max(1, t.rating || 5)) }).map((_, i) => (
                <Star key={i} className="h-4 w-4 fill-current" aria-hidden="true" />
              ))}
            </div>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
          </div>

          <footer className="flex items-center gap-3 pt-4 border-t border-slate-100">
            {t.avatarUrl && (
              <div className="h-10 w-10 rounded-full overflow-hidden bg-slate-100 shrink-0">
                <SafeCmsImage src={t.avatarUrl} alt={t.authorName} />
              </div>
            )}
            <div className="text-xs">
              <p className="font-bold text-navy-900">{t.authorName}</p>
              <p className="text-slate-500">{t.authorRole} &bull; {t.organization}</p>
              {t.relatedService && (
                <p className="text-[11px] font-medium text-indigoStudio-700">{t.relatedService}</p>
              )}
            </div>
          </footer>
        </blockquote>
      ))}
    </div>
  );
}

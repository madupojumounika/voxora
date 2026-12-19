'use client';

import React, { useEffect, useState } from 'react';
import { FileLock2, ShieldCheck } from 'lucide-react';
import type { LegalDoc } from '@/components/admin/cms/cmsTypes';
import { apiFetch } from '@/lib/api';

export function LegalTabsClient({
  privacyDoc: initialPrivacy,
  termsDoc: initialTerms,
  serverOffline = false,
}: {
  privacyDoc: LegalDoc | null;
  termsDoc: LegalDoc | null;
  serverOffline?: boolean;
}) {
  const [privacyDoc, setPrivacyDoc] = useState<LegalDoc | null>(initialPrivacy);
  const [termsDoc, setTermsDoc] = useState<LegalDoc | null>(initialTerms);
  const [loading, setLoading] = useState(serverOffline);
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms'>('privacy');
  const activeDoc = activeTab === 'privacy' ? privacyDoc : termsDoc;
  const label = activeTab === 'privacy' ? 'Privacy Policy' : 'Terms of Service';

  useEffect(() => {
    if (!serverOffline) return;
    let active = true;
    setLoading(true);
    Promise.all([
      apiFetch<{ document: LegalDoc }>('/api/v1/public/legal/privacy')
        .then((r) => r.document)
        .catch(() => null),
      apiFetch<{ document: LegalDoc }>('/api/v1/public/legal/terms')
        .then((r) => r.document)
        .catch(() => null),
    ])
      .then(([p, t]) => {
        if (!active) return;
        setPrivacyDoc(p);
        setTermsDoc(t);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serverOffline]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Legal policy documents">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'privacy'}
          onClick={() => setActiveTab('privacy')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === 'privacy'
              ? 'bg-navy-900 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Privacy Policy
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'terms'}
          onClick={() => setActiveTab('terms')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === 'terms'
              ? 'bg-navy-900 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Terms of Service
        </button>
      </div>

      {loading ? (
        <div className="h-48 rounded-3xl border border-slate-200 bg-white animate-pulse" />
      ) : !activeDoc ? (
        <section className="rounded-3xl border border-amber-200 bg-amber-50/70 p-8 space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-white border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
            <FileLock2 className="h-3.5 w-3.5" aria-hidden="true" />
            Pending Formal Legal Publication
          </div>
          <h2 className="text-xl font-bold text-navy-900">{label} — Unpublished Draft</h2>
          <p className="text-sm text-slate-700 leading-relaxed max-w-2xl">
            Tavlori’s {label} is currently undergoing legal review and remains unpublished. To ensure accuracy and compliance, draft legal documents are not exposed publicly until formally approved and published through Admin Governance.
          </p>
        </section>
      ) : (
        <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-6">
          <header className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold text-navy-900">{activeDoc.title}</h2>
              <p className="text-xs text-slate-500 mt-1">
                Version: <span className="font-mono font-semibold">{activeDoc.version}</span>
                {activeDoc.effectiveDate &&
                  ` • Effective: ${new Date(activeDoc.effectiveDate).toLocaleDateString()}`}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Published Policy
            </span>
          </header>

          <div className="space-y-6">
            {activeDoc.sections.map((sec, idx) => (
              <section key={idx} className="space-y-2">
                <h3 className="text-lg font-bold text-navy-900">{sec.heading}</h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{sec.body}</p>
              </section>
            ))}
          </div>
        </article>
      )}
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Compass, ShieldCheck, Target } from 'lucide-react';
import type { CmsPageDoc, SiteSettingsDoc } from '@/components/admin/cms/cmsTypes';
import { apiFetch } from '@/lib/api';
import { cleanTextOrFallback, isPlaceholderValue, OFFICIAL_TAGLINE } from '@/lib/publicCms';
import { PageHeroBanner, RenderCmsSections, SafeCmsImage } from './CmsHelpers';

export function AboutClient({
  initialSettings,
  initialPage,
}: {
  initialSettings: SiteSettingsDoc | null;
  initialPage: CmsPageDoc | null;
}) {
  const [settings, setSettings] = useState<SiteSettingsDoc | null>(initialSettings);
  const [page, setPage] = useState<CmsPageDoc | null>(initialPage);

  useEffect(() => {
    if (initialSettings && initialPage) return;
    Promise.all([
      apiFetch<{ settings: SiteSettingsDoc | null }>('/api/v1/public/site').catch(() => null),
      apiFetch<{ page: CmsPageDoc | null }>('/api/v1/public/pages/about').catch(() => null),
    ]).then(([sRes, pRes]) => {
      if (sRes?.settings) setSettings(sRes.settings);
      if (pRes?.page) setPage(pRes.page);
    });
  }, [initialSettings, initialPage]);

  const brandName = cleanTextOrFallback(settings?.brandName, 'Tavlori');
  const overviewSection = page?.sections?.[0];
  const visionText = cleanTextOrFallback(
    settings?.vision,
    'Every student builds the confidence, structured reasoning, and communication discipline needed to participate thoughtfully in classrooms and civic life.'
  );
  const missionText = cleanTextOrFallback(
    settings?.mission,
    'Design educator-governed educational technology that pairs calm speaking rehearsal and five-part argumentation with strict youth safety and privacy safeguards.'
  );
  const overviewBody = cleanTextOrFallback(
    overviewSection?.body,
    `${brandName} creates focused educational technology centered on oral communication, evidence-backed reasoning, and youth safety governance. Our integrated Voxora Studio supports Grades 5–12 learners with guided speech rehearsal, five-part argument mapping, and side-consistent AI debate practice.`
  );

  return (
    <>
      <PageHeroBanner
        badge={`About ${brandName}`}
        title={cleanTextOrFallback(page?.title, `About ${brandName}`)}
        subtitle={cleanTextOrFallback(overviewSection?.subheading, OFFICIAL_TAGLINE)}
        description={overviewBody}
        ctaLabel="Explore Services"
        ctaHref="/services"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-2.5 shadow-xs">
            <Target className="h-5 w-5 text-indigoStudio-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-navy-900">Mission</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{missionText}</p>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-2.5 shadow-xs">
            <Compass className="h-5 w-5 text-indigoStudio-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-navy-900">Vision</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{visionText}</p>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-2.5 shadow-xs">
            <ShieldCheck className="h-5 w-5 text-indigoStudio-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-navy-900">Safety &amp; Stewardship</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Multi-tenant school isolation, consent-gated student audio, and transparent draft governance across public and school portals.
            </p>
          </div>
        </div>

        {overviewSection?.mediaUrl && (
          <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-xs">
            <div className="lg:col-span-6 aspect-[16/10] bg-slate-100">
              <SafeCmsImage
                src={overviewSection.mediaUrl}
                fallbackSrc="/images/about-campus.jpg"
                alt="Educator reviewing student communication milestones"
              />
            </div>
            <div className="lg:col-span-6 p-8 flex flex-col justify-center space-y-4">
              <h2 className="text-2xl font-bold text-navy-900">Built for Schools &amp; Institutional Trust</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every workflow in Voxora Studio keeps teachers and school administrators in authority—from rubric versioning and topic approval to configurable retention windows and immutable audit trails.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition"
                >
                  Connect with {brandName} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/careers"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-navy-900 text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Explore Careers
                </Link>
              </div>
            </div>
          </div>
        )}

        {page?.sections && (
          <RenderCmsSections
            sections={page.sections}
            skipKeys={overviewSection && !isPlaceholderValue(overviewSection.body) ? [overviewSection.sectionKey] : []}
          />
        )}
      </div>
    </>
  );
}

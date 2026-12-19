import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, ShieldCheck, Target } from 'lucide-react';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { PageHeroBanner, RenderCmsSections, SafeCmsImage } from '@/components/public/CmsHelpers';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicPageServer,
  fetchSiteSettingsServer,
  isPlaceholderValue,
  OFFICIAL_TAGLINE,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const [settings, page] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('about'),
  ]);
  return buildCorporateMetadata({
    title: cleanTextOrFallback(page?.seoTitle, 'About Us'),
    description: cleanTextOrFallback(
      page?.seoDescription || settings?.defaultSeoDescription,
      'Learn about Tavlori’s mission, vision, and approach to student communication and educational technology.'
    ),
    path: '/about',
  });
}

export default async function AboutPage() {
  const [settings, page] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('about'),
  ]);

  const brandName = cleanTextOrFallback(settings?.brandName, 'Tavlori');
  const overviewSection = page?.sections?.[0];
  const visionText = cleanTextOrFallback(
    settings?.vision,
    'Equip learners with structured speaking habits, respectful debate skills, and clarity of thought.'
  );
  const missionText = cleanTextOrFallback(
    settings?.mission,
    'Build safe, transparent, educator-governed EdTech products anchored by Voxora K-12 Speaking & Debate Studio.'
  );
  const overviewBody = cleanTextOrFallback(
    overviewSection?.body,
    `${brandName} creates focused educational technology centered on oral communication, evidence-backed reasoning, and youth safety governance. Our integrated Voxora Studio supports Grades 5–12 learners with guided speech rehearsal, five-part argument mapping, and side-consistent AI debate practice.`
  );

  return (
    <PublicSiteShell settings={settings}>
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
                fallbackSrc="/images/teacher-admin.jpg"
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
    </PublicSiteShell>
  );
}

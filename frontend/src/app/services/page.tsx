import type { Metadata } from 'next';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { PageHeroBanner, RenderCmsSections } from '@/components/public/CmsHelpers';
import { ServicesCatalogClient } from '@/components/public/ServicesCatalogClient';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicPageServer,
  fetchPublicServicesServer,
  fetchSiteSettingsServer,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchPublicPageServer('services');
  return buildCorporateMetadata({
    title: cleanTextOrFallback(page?.seoTitle, 'Services & Products'),
    description: cleanTextOrFallback(
      page?.seoDescription,
      'Explore Tavlori’s educational platforms and Voxora K-12 Speaking & Debate Studio.'
    ),
    path: '/services',
  });
}

export default async function ServicesPage() {
  const [settings, page, servicesData] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('services'),
    fetchPublicServicesServer(),
  ]);

  const introSection = page?.sections?.[0];

  return (
    <PublicSiteShell settings={settings}>
      <PageHeroBanner
        badge="Services & Solutions"
        title={cleanTextOrFallback(page?.title, 'Services & Products')}
        subtitle={cleanTextOrFallback(introSection?.subheading, 'Built around Voxora K-12 Oracy & Debate')}
        description={cleanTextOrFallback(
          introSection?.body,
          'Browse published software platforms and institutional services managed dynamically through Tavlori CMS.'
        )}
        ctaLabel="Request Pilot Information"
        ctaHref="/contact"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
        <ServicesCatalogClient
          initialServices={servicesData.services}
          categories={servicesData.categories}
          serverOffline={!settings}
        />

        {page?.sections && (
          <RenderCmsSections
            sections={page.sections}
            skipKeys={introSection ? [introSection.sectionKey] : []}
          />
        )}
      </div>
    </PublicSiteShell>
  );
}

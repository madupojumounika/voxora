import type { Metadata } from 'next';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { PageHeroBanner } from '@/components/public/CmsHelpers';
import { ClientsDirectoryClient } from '@/components/public/ClientsDirectoryClient';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicClientsServer,
  fetchPublicPageServer,
  fetchSiteSettingsServer,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchPublicPageServer('clients');
  return buildCorporateMetadata({
    title: cleanTextOrFallback(page?.seoTitle, 'Clients & Partners'),
    description: cleanTextOrFallback(
      page?.seoDescription,
      'Verified educational institutions, organizations, and strategic partners collaborating with Tavlori.'
    ),
    path: '/clients',
  });
}

export default async function ClientsPage() {
  const [settings, page, items] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('clients'),
    fetchPublicClientsServer(),
  ]);

  const introSection = page?.sections?.[0];

  return (
    <PublicSiteShell settings={settings}>
      <PageHeroBanner
        badge="Clients & Partners"
        title={cleanTextOrFallback(page?.title, 'Clients & Strategic Partners')}
        subtitle={cleanTextOrFallback(introSection?.subheading, 'Institutional & Technology Collaborations')}
        description={cleanTextOrFallback(
          introSection?.body,
          'Verified client organizations and strategic partners published via Tavlori CMS.'
        )}
        ctaLabel="Partner With Us"
        ctaHref="/contact"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <ClientsDirectoryClient initialItems={items} serverOffline={!settings} />
      </div>
    </PublicSiteShell>
  );
}

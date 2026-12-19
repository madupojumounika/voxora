import type { Metadata } from 'next';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { PageHeroBanner } from '@/components/public/CmsHelpers';
import { CareersClient } from '@/components/public/CareersClient';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicCareersServer,
  fetchPublicPageServer,
  fetchSiteSettingsServer,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchPublicPageServer('careers');
  return buildCorporateMetadata({
    title: cleanTextOrFallback(page?.seoTitle, 'Careers & Internships'),
    description: cleanTextOrFallback(
      page?.seoDescription,
      'Explore open roles and internship opportunities at Tavlori.'
    ),
    path: '/careers',
  });
}

export default async function CareersPage() {
  const [settings, page, careersData] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('careers'),
    fetchPublicCareersServer(),
  ]);

  const introSection = page?.sections?.[0];

  return (
    <PublicSiteShell settings={settings}>
      <PageHeroBanner
        badge="Careers at Tavlori"
        title={cleanTextOrFallback(page?.title, 'Careers & Internships')}
        subtitle={cleanTextOrFallback(introSection?.subheading, 'Build Calm, Student-Safe Educational Technology')}
        description={cleanTextOrFallback(
          introSection?.body,
          'Browse published open positions managed in the Tavlori CMS. Applicant resumes are stored privately outside public web directories.'
        )}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <CareersClient
          initialOpenings={careersData.openings}
          departments={careersData.departments}
          serverOffline={!settings}
        />
      </div>
    </PublicSiteShell>
  );
}

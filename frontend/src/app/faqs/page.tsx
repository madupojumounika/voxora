import type { Metadata } from 'next';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { PageHeroBanner } from '@/components/public/CmsHelpers';
import { FaqAccordionClient } from '@/components/public/FaqAccordionClient';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicFaqsServer,
  fetchPublicPageServer,
  fetchSiteSettingsServer,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchPublicPageServer('faqs');
  return buildCorporateMetadata({
    title: cleanTextOrFallback(page?.seoTitle, 'Frequently Asked Questions'),
    description: cleanTextOrFallback(
      page?.seoDescription,
      'Answers to common questions about Tavlori and the Voxora K-12 platform.'
    ),
    path: '/faqs',
  });
}

export default async function FaqsPage() {
  const [settings, page, faqsData] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('faqs'),
    fetchPublicFaqsServer(),
  ]);

  const introSection = page?.sections?.[0];

  return (
    <PublicSiteShell settings={settings}>
      <PageHeroBanner
        badge="Help Center"
        title={cleanTextOrFallback(page?.title, 'Frequently Asked Questions')}
        subtitle={cleanTextOrFallback(introSection?.subheading, 'Answers Managed Dynamically via CMS')}
        description={cleanTextOrFallback(
          introSection?.body,
          'Browse published answers by category or reach out if you need additional details.'
        )}
        ctaLabel="Contact Support"
        ctaHref="/contact"
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <FaqAccordionClient initialFaqs={faqsData.faqs} serverOffline={!settings} />
      </div>
    </PublicSiteShell>
  );
}

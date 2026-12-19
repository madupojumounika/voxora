import type { Metadata } from 'next';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { PageHeroBanner } from '@/components/public/CmsHelpers';
import { ContactFormClient } from '@/components/public/ContactFormClient';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicPageServer,
  fetchSiteSettingsServer,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchPublicPageServer('contact');
  return buildCorporateMetadata({
    title: cleanTextOrFallback(page?.seoTitle, 'Contact Us'),
    description: cleanTextOrFallback(
      page?.seoDescription,
      'Reach the Tavlori team for institutional demos, partnerships, and general support.'
    ),
    path: '/contact',
  });
}

export default async function ContactPage() {
  const [settings, page] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('contact'),
  ]);

  const introSection = page?.sections?.[0];

  return (
    <PublicSiteShell settings={settings}>
      <PageHeroBanner
        badge="Contact Us"
        title={cleanTextOrFallback(page?.title, 'Contact Us')}
        subtitle={cleanTextOrFallback(introSection?.subheading, 'Start a Conversation with Tavlori')}
        description={cleanTextOrFallback(
          introSection?.body,
          'Submit an enquiry below for school pilot requests, platform support, or general corporate questions.'
        )}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <ContactFormClient settings={settings} serverOffline={!settings} />
      </div>
    </PublicSiteShell>
  );
}

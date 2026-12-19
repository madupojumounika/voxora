import type { Metadata } from 'next';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { PageHeroBanner } from '@/components/public/CmsHelpers';
import { TestimonialsClient } from '@/components/public/TestimonialsClient';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicPageServer,
  fetchPublicTestimonialsServer,
  fetchSiteSettingsServer,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchPublicPageServer('testimonials');
  return buildCorporateMetadata({
    title: cleanTextOrFallback(page?.seoTitle, 'Testimonials & Reviews'),
    description: cleanTextOrFallback(
      page?.seoDescription,
      'Verified customer stories, school feedback, and reviews published through Tavlori CMS.'
    ),
    path: '/testimonials',
  });
}

export default async function TestimonialsPage() {
  const [settings, page, testimonials] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('testimonials'),
    fetchPublicTestimonialsServer(),
  ]);

  const introSection = page?.sections?.[0];

  return (
    <PublicSiteShell settings={settings}>
      <PageHeroBanner
        badge="Testimonials & Reviews"
        title={cleanTextOrFallback(page?.title, 'Testimonials & Reviews')}
        subtitle={cleanTextOrFallback(introSection?.subheading, 'Verified Educator & Partner Feedback')}
        description={cleanTextOrFallback(
          introSection?.body,
          'Verified reviews and customer feedback published in the Tavlori CMS.'
        )}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <TestimonialsClient initialTestimonials={testimonials} serverOffline={!settings} />
      </div>
    </PublicSiteShell>
  );
}

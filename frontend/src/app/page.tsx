import type { Metadata } from 'next';
import { HomeView } from '@/components/public/HomeView';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicBlogListServer,
  fetchPublicClientsServer,
  fetchPublicFaqsServer,
  fetchPublicPageServer,
  fetchPublicServicesServer,
  fetchPublicTestimonialsServer,
  fetchSiteSettingsServer,
  OFFICIAL_TAGLINE,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const [settings, homePage] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('home'),
  ]);
  const brand = cleanTextOrFallback(settings?.brandName, 'Tavlori');
  const title = cleanTextOrFallback(homePage?.seoTitle, `${brand} | ${OFFICIAL_TAGLINE}`);
  const description = cleanTextOrFallback(
    homePage?.seoDescription || settings?.defaultSeoDescription,
    'Tavlori builds trustworthy education technology and Voxora Studio for K-12 public speaking and structured debate.'
  );
  return buildCorporateMetadata({ title, description, path: '/' });
}

export default async function HomePage() {
  const [settings, homePage, servicesData, blogData, clients, testimonials, faqsData] =
    await Promise.all([
      fetchSiteSettingsServer(),
      fetchPublicPageServer('home'),
      fetchPublicServicesServer(),
      fetchPublicBlogListServer({ limit: 3 }),
      fetchPublicClientsServer(),
      fetchPublicTestimonialsServer(),
      fetchPublicFaqsServer(),
    ]);

  return (
    <HomeView
      settings={settings}
      homePage={homePage}
      services={servicesData.services}
      posts={blogData.posts}
      clients={clients}
      testimonials={testimonials}
      faqs={faqsData.faqs}
    />
  );
}

import type { Metadata } from 'next';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { AboutClient } from '@/components/public/AboutClient';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicPageServer,
  fetchSiteSettingsServer,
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
      'Learn about Tavlori’s mission, vision, values, and educational technology platform.'
    ),
    path: '/about',
  });
}

export default async function AboutPage() {
  const [settings, page] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('about'),
  ]);

  return (
    <PublicSiteShell settings={settings}>
      <AboutClient initialSettings={settings} initialPage={page} />
    </PublicSiteShell>
  );
}

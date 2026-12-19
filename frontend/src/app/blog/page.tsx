import type { Metadata } from 'next';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { PageHeroBanner } from '@/components/public/CmsHelpers';
import { BlogListClient } from '@/components/public/BlogListClient';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicBlogListServer,
  fetchPublicPageServer,
  fetchSiteSettingsServer,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const page = await fetchPublicPageServer('blog');
  return buildCorporateMetadata({
    title: cleanTextOrFallback(page?.seoTitle, 'Blog & Insights'),
    description: cleanTextOrFallback(
      page?.seoDescription,
      'Published educational research, classroom communication strategies, and Tavlori product updates.'
    ),
    path: '/blog',
  });
}

export default async function BlogIndexPage() {
  const [settings, page, blogData] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicPageServer('blog'),
    fetchPublicBlogListServer({ page: 1, limit: 9 }),
  ]);

  const introSection = page?.sections?.[0];

  return (
    <PublicSiteShell settings={settings}>
      <PageHeroBanner
        badge="Blog & Insights"
        title={cleanTextOrFallback(page?.title, 'Blog & Insights')}
        subtitle={cleanTextOrFallback(introSection?.subheading, 'Perspectives on Voice, Oracy & Safe EdTech')}
        description={cleanTextOrFallback(
          introSection?.body,
          'Read published articles, teaching guides, and company announcements from Tavlori.'
        )}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <BlogListClient
          initialPosts={blogData.posts}
          initialCategories={blogData.categories}
          initialTotal={blogData.total}
          initialTotalPages={blogData.totalPages}
          serverOffline={!settings}
        />
      </div>
    </PublicSiteShell>
  );
}

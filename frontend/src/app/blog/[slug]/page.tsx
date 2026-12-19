import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Calendar, Tag, User } from 'lucide-react';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { SafeCmsImage } from '@/components/public/CmsHelpers';
import {
  buildCorporateMetadata,
  fetchPublicBlogPostServer,
  fetchSiteSettingsServer,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchPublicBlogPostServer(slug);
  if (!post) {
    return buildCorporateMetadata({
      title: 'Article Not Found',
      description: 'The requested article is unavailable or not yet published.',
      path: `/blog/${slug}`,
    });
  }
  return buildCorporateMetadata({
    title: post.title,
    description: post.excerpt,
    path: `/blog/${post.slug}`,
  });
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [settings, post] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicBlogPostServer(slug),
  ]);

  if (!post) {
    return (
      <PublicSiteShell settings={settings}>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
          <span className="inline-flex rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
            Not Found or Unpublished
          </span>
          <h1 className="text-3xl font-extrabold text-navy-900">Article Unavailable</h1>
          <p className="text-sm text-slate-600">
            This insight could not be found or has not been published yet.
          </p>
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 rounded-xl bg-indigoStudio-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigoStudio-700 transition"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Insights
          </Link>
        </div>
      </PublicSiteShell>
    );
  }

  return (
    <PublicSiteShell settings={settings}>
      <article className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigoStudio-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to all insights
        </Link>

        <header className="space-y-4">
          <span className="inline-flex rounded-full bg-indigoStudio-50 px-3 py-1 text-xs font-semibold text-indigoStudio-700">
            {post.category}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-navy-900">
            {post.title}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">{post.excerpt}</p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-navy-900">
              <User className="h-3.5 w-3.5 text-indigoStudio-600" aria-hidden="true" />
              {post.authorName}
            </span>
            {post.publishedAt && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-indigoStudio-600" aria-hidden="true" />
                {new Date(post.publishedAt).toLocaleDateString()}
              </span>
            )}
          </div>
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
                >
                  <Tag className="h-3 w-3" aria-hidden="true" />
                  {tag}
                </span>
              ))}
            </div>
          )}
        </header>

        {post.coverMediaUrl && (
          <div className="overflow-hidden rounded-3xl border border-slate-200 aspect-[16/9] bg-slate-100">
            <SafeCmsImage src={post.coverMediaUrl} fallbackSrc="/images/blog-ai-k12-education.jpg" alt={post.title} />
          </div>
        )}

        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 space-y-5 text-sm sm:text-base text-slate-700 leading-relaxed">
          {post.bodyParagraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </article>
    </PublicSiteShell>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Search, Tag } from 'lucide-react';
import type { BlogPostDoc } from '@/components/admin/cms/cmsTypes';
import { apiFetch } from '@/lib/api';
import { SafeCmsImage } from './CmsHelpers';

export function BlogListClient({
  initialPosts,
  initialCategories,
  initialTotal,
  initialTotalPages,
  serverOffline = false,
}: {
  initialPosts: BlogPostDoc[];
  initialCategories: string[];
  initialTotal: number;
  initialTotalPages: number;
  serverOffline?: boolean;
}) {
  const [posts, setPosts] = useState<BlogPostDoc[]>(initialPosts);
  const [categories, setCategories] = useState<string[]>(initialCategories);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(serverOffline);
  const [error, setError] = useState<string | null>(null);

  async function fetchPosts(nextPage: number, nextCat: string, nextQ: string) {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(nextPage), limit: '9' });
      if (nextCat) qs.set('category', nextCat);
      if (nextQ.trim()) qs.set('q', nextQ.trim());
      const res = await apiFetch<{
        posts: BlogPostDoc[];
        categories: string[];
        total: number;
        page: number;
        totalPages: number;
      }>(`/api/v1/public/blog?${qs.toString()}`);
      setPosts(res.posts);
      setCategories(res.categories);
      setTotal(res.total);
      setPage(res.page);
      setTotalPages(res.totalPages);
    } catch {
      setError('Unable to load published articles right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (serverOffline) {
      fetchPosts(1, '', '');
    }
  }, [serverOffline]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    fetchPosts(1, selectedCategory, search);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('');
              fetchPosts(1, '', search);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              !selectedCategory ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Topics
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                fetchPosts(1, cat, search);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                selectedCategory === cat ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex gap-2 min-w-[240px] flex-1 sm:flex-initial">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search blog articles"
              placeholder="Search insights..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigoStudio-600"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-indigoStudio-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigoStudio-700 disabled:opacity-50"
          >
            Search
          </button>
        </form>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-3xl border border-slate-200 bg-white animate-pulse p-6" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
          <p className="text-sm font-bold text-navy-900">No published articles available yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Published articles, curriculum announcements, and product updates added through Tavlori CMS will appear here automatically.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((post) => (
              <Link
                key={post._id}
                href={`/blog/${post.slug}`}
                className="group rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-indigoStudio-300 transition flex flex-col justify-between"
              >
                <div>
                  {post.coverMediaUrl && (
                    <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                      <SafeCmsImage src={post.coverMediaUrl} fallbackSrc="/images/blog-ai-k12-education.jpg" alt={post.title} />
                    </div>
                  )}
                  <div className="p-6 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold uppercase tracking-wider text-indigoStudio-700">
                        {post.category}
                      </span>
                      {post.publishedAt && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {new Date(post.publishedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-bold text-navy-900 group-hover:text-indigoStudio-700 transition">
                      {post.title}
                    </h2>
                    <p className="text-sm text-slate-600 line-clamp-3">{post.excerpt}</p>
                    {post.tags && post.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {post.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                          >
                            <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="px-6 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-600">By {post.authorName}</span>
                  <span className="text-indigoStudio-700 inline-flex items-center gap-1">
                    Read <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-600 pt-2">
              <span>
                Page {page} of {totalPages} ({total} published articles)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => fetchPosts(page - 1, selectedCategory, search)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => fetchPosts(page + 1, selectedCategory, search)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

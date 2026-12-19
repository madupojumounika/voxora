import type { Metadata } from 'next';
import type {
  BlogPostDoc,
  CareerOpeningDoc,
  ClientPartnerDoc,
  CmsPageDoc,
  FaqDoc,
  LegalDoc,
  ServiceDoc,
  SiteSettingsDoc,
  TestimonialDoc,
} from '@/components/admin/cms/cmsTypes';

export const OFFICIAL_TAGLINE = 'Empowering Every Voice. Building Confident Communicators.';

function getBackendApiOrigin(): string {
  return (process.env.NEXT_PUBLIC_API_ORIGIN || 'http://localhost:5000').replace(/\/+$/, '');
}

export function isPlaceholderValue(value?: string | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return !trimmed || trimmed.startsWith('[Placeholder:');
}

export function cleanTextOrFallback(value: string | undefined | null, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('[Placeholder:')) return fallback;
  return trimmed;
}

export function formatPlaceholderText(value: string | undefined | null, fallback: string): {
  text: string;
  isPlaceholder: boolean;
} {
  if (!value || !value.trim()) {
    return { text: fallback, isPlaceholder: true };
  }
  const trimmed = value.trim();
  const match = trimmed.match(/^\[Placeholder:\s*(.*?)\]$/i);
  if (match) {
    return { text: match[1] || fallback, isPlaceholder: true };
  }
  return { text: trimmed, isPlaceholder: false };
}

export async function fetchPublicServerJson<T>(path: string): Promise<T | null> {
  const origin = getBackendApiOrigin();
  const url = `${origin}${path.startsWith('/') ? path : `/${path}`}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchSiteSettingsServer(): Promise<SiteSettingsDoc | null> {
  const data = await fetchPublicServerJson<{ settings: SiteSettingsDoc | null }>('/api/v1/public/site');
  return data?.settings || null;
}

export async function fetchPublicPageServer(slug: string): Promise<CmsPageDoc | null> {
  const data = await fetchPublicServerJson<{ page: CmsPageDoc | null }>(`/api/v1/public/pages/${slug}`);
  return data?.page || null;
}

export async function fetchPublicServicesServer(): Promise<{
  services: ServiceDoc[];
  categories: string[];
}> {
  const data = await fetchPublicServerJson<{ services: ServiceDoc[]; categories: string[] }>(
    '/api/v1/public/services'
  );
  return {
    services: Array.isArray(data?.services) ? data.services : [],
    categories: Array.isArray(data?.categories) ? data.categories : [],
  };
}

export async function fetchPublicBlogListServer(params?: {
  page?: number;
  limit?: number;
  category?: string;
  q?: string;
}): Promise<{
  posts: BlogPostDoc[];
  categories: string[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.category) qs.set('category', params.category);
  if (params?.q) qs.set('q', params.q);
  const query = qs.toString() ? `?${qs.toString()}` : '';
  const data = await fetchPublicServerJson<{
    posts: BlogPostDoc[];
    categories: string[];
    total: number;
    page: number;
    totalPages: number;
  }>(`/api/v1/public/blog${query}`);
  return {
    posts: Array.isArray(data?.posts) ? data.posts : [],
    categories: Array.isArray(data?.categories) ? data.categories : [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    totalPages: data?.totalPages ?? 1,
  };
}

export async function fetchPublicBlogPostServer(slug: string): Promise<BlogPostDoc | null> {
  const data = await fetchPublicServerJson<{ post: BlogPostDoc }>(`/api/v1/public/blog/${slug}`);
  return data?.post || null;
}

export async function fetchPublicCareersServer(): Promise<{
  openings: CareerOpeningDoc[];
  departments: string[];
}> {
  const data = await fetchPublicServerJson<{ openings: CareerOpeningDoc[]; departments: string[] }>(
    '/api/v1/public/careers'
  );
  return {
    openings: Array.isArray(data?.openings) ? data.openings : [],
    departments: Array.isArray(data?.departments) ? data.departments : [],
  };
}

export async function fetchPublicClientsServer(): Promise<ClientPartnerDoc[]> {
  const data = await fetchPublicServerJson<{ items: ClientPartnerDoc[] }>('/api/v1/public/clients');
  return Array.isArray(data?.items) ? data.items : [];
}

export async function fetchPublicTestimonialsServer(): Promise<TestimonialDoc[]> {
  const data = await fetchPublicServerJson<{ testimonials: TestimonialDoc[] }>('/api/v1/public/testimonials');
  return Array.isArray(data?.testimonials) ? data.testimonials : [];
}

export async function fetchPublicFaqsServer(): Promise<{
  faqs: FaqDoc[];
  categories: string[];
}> {
  const data = await fetchPublicServerJson<{ faqs: FaqDoc[]; categories: string[] }>('/api/v1/public/faqs');
  return {
    faqs: Array.isArray(data?.faqs) ? data.faqs : [],
    categories: Array.isArray(data?.categories) ? data.categories : [],
  };
}

export async function fetchPublicLegalDocServer(type: 'privacy' | 'terms'): Promise<LegalDoc | null> {
  const data = await fetchPublicServerJson<{ document: LegalDoc }>(`/api/v1/public/legal/${type}`);
  return data?.document || null;
}

export function buildCorporateMetadata(options: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title: options.title,
    description: options.description,
    openGraph: {
      title: options.title,
      description: options.description,
      url: options.path,
      siteName: 'Tavlori',
      type: 'website',
    },
  };
}

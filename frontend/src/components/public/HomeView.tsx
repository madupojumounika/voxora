'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  Lock,
  MessageSquareQuote,
  ShieldCheck,
} from 'lucide-react';
import type {
  BlogPostDoc,
  ClientPartnerDoc,
  CmsPageDoc,
  FaqDoc,
  ServiceDoc,
  SiteSettingsDoc,
  TestimonialDoc,
} from '@/components/admin/cms/cmsTypes';
import { PublicSiteShell } from './PublicSiteShell';
import { SafeCmsImage } from './CmsHelpers';
import { apiFetch } from '@/lib/api';
import { cleanTextOrFallback, isPlaceholderValue, OFFICIAL_TAGLINE } from '@/lib/publicCms';

const LEARNING_HIGHLIGHTS = [
  {
    id: 'speaking',
    label: 'Speaking Arena',
    badge: 'Low-Pressure Oracy',
    title: 'Impromptu speaking rehearsal without live-audience anxiety',
    description:
      'Students choose an approved grade-band prompt, organize thoughts with an optional 3-bullet scaffold, record via microphone (or switch cleanly to Typed Fallback), and verify transcripts before formative feedback.',
    bullets: [
      'Configurable preparation timer with early-start & scaffold toggle',
      'Private tenant-isolated audio storage with 1–90 day school retention',
      'Delivery metrics separated—typed mode marked Not Assessed without penalty',
    ],
    image: '/images/speaking-arena.jpg',
    fallbackImage: '/images/speaking-arena.svg',
  },
  {
    id: 'argument',
    label: 'Argument Lab',
    badge: 'Structured Reasoning',
    title: 'Turn scattered ideas into logical five-part arguments',
    description:
      'Learners map Claim, Supporting Reason, Concrete Evidence, Likely Counterargument, and Rebuttal in guided cards with automatic readiness checks and live auto-save.',
    bullets: [
      'Real-time readiness hints catch unsupported claims or missing rebuttals',
      'Continuous auto-save prevents lost student work',
      'Carry structured notes directly into the AI Debate Room',
    ],
    image: '/images/argument-tab.jpg',
    fallbackImage: '/images/hero-studio.svg',
  },
  {
    id: 'debate',
    label: 'AI Debate Room',
    badge: 'Side-Consistent Sparring',
    title: 'Turn-based 1-on-1 debate against a bounded practice partner',
    description:
      'Students select Affirmative or Negative on an approved classroom motion and spar across 2–4 structured turns with dual-layer Tier 1–4 moderation and instant Safe Exit.',
    bullets: [
      'Side-locked debate opponent focused strictly on claims and reasoning',
      'Collapsible Argument Lab notes drawer alongside the turn feed',
      'Persistent Safe Exit control accessible on every turn',
    ],
    image: '/images/ai-debate.jpg',
    fallbackImage: '/images/ai-debate.svg',
  },
  {
    id: 'governance',
    label: 'Teacher & Admin Governance',
    badge: 'Human Oversight & Privacy',
    title: 'Educators oversee coaching while administrators govern tenant safety',
    description:
      'Teachers manage class invite codes, grade-filtered assignments, private recording reviews, and rubric overrides while School and Platform Admins enforce safety, quotas, and audit trails.',
    bullets: [
      'Tenant-scoped School Admin & global Platform Admin consoles',
      'Immutable PII-redacted audit logs and CSV exports',
      'Consent-gated student recording & verifiable deletion workflows',
    ],
    image: '/images/teacher-admin.jpg',
    fallbackImage: '/images/teacher-admin.svg',
  },
] as const;

export function HomeView({
  settings: initialSettings,
  homePage: initialHomePage,
  services: initialServices,
  posts: initialPosts,
  clients: initialClients,
  testimonials: initialTestimonials,
  faqs: initialFaqs,
}: {
  settings: SiteSettingsDoc | null;
  homePage: CmsPageDoc | null;
  services: ServiceDoc[];
  posts: BlogPostDoc[];
  clients: ClientPartnerDoc[];
  testimonials: TestimonialDoc[];
  faqs: FaqDoc[];
}) {
  const [settings, setSettings] = useState<SiteSettingsDoc | null>(initialSettings);
  const [homePage, setHomePage] = useState<CmsPageDoc | null>(initialHomePage);
  const [services, setServices] = useState<ServiceDoc[]>(initialServices);
  const [posts, setPosts] = useState<BlogPostDoc[]>(initialPosts);
  const [clients, setClients] = useState<ClientPartnerDoc[]>(initialClients);
  const [testimonials, setTestimonials] = useState<TestimonialDoc[]>(initialTestimonials);
  const [faqs, setFaqs] = useState<FaqDoc[]>(initialFaqs);
  const [activeTabId, setActiveTabId] = useState<'speaking' | 'argument' | 'debate' | 'governance'>('speaking');
  const [openFaq, setOpenFaq] = useState<number>(0);

  useEffect(() => {
    if (initialSettings) return;
    Promise.all([
      apiFetch<{ settings: SiteSettingsDoc | null }>('/api/v1/public/site').catch(() => null),
      apiFetch<{ page: CmsPageDoc | null }>('/api/v1/public/pages/home').catch(() => null),
      apiFetch<{ services: ServiceDoc[] }>('/api/v1/public/services').catch(() => null),
      apiFetch<{ posts: BlogPostDoc[] }>('/api/v1/public/blog?limit=3').catch(() => null),
      apiFetch<{ items: ClientPartnerDoc[] }>('/api/v1/public/clients').catch(() => null),
      apiFetch<{ testimonials: TestimonialDoc[] }>('/api/v1/public/testimonials').catch(() => null),
      apiFetch<{ faqs: FaqDoc[] }>('/api/v1/public/faqs').catch(() => null),
    ]).then(([sRes, pRes, svRes, bRes, cRes, tRes, fRes]) => {
      if (sRes?.settings) setSettings(sRes.settings);
      if (pRes?.page) setHomePage(pRes.page);
      if (svRes?.services) setServices(svRes.services);
      if (bRes?.posts) setPosts(bRes.posts);
      if (cRes?.items) setClients(cRes.items);
      if (tRes?.testimonials) setTestimonials(tRes.testimonials);
      if (fRes?.faqs) setFaqs(fRes.faqs);
    });
  }, [initialSettings]);

  const brandName = cleanTextOrFallback(settings?.brandName, 'Tavlori');
  const tagline = cleanTextOrFallback(settings?.tagline, OFFICIAL_TAGLINE);
  const heroSection = homePage?.sections?.find((s) => s.sectionKey === 'hero') || homePage?.sections?.[0];
  const heroMedia = heroSection?.mediaUrl || '/images/hero-studio.jpg';
  const heroSummary = cleanTextOrFallback(
    heroSection?.body,
    'Tavlori builds trustworthy educational technology and digital learning platforms. Our flagship Voxora Studio equips Grades 5–12 learners with structured speaking rehearsal, five-part argument mapping, and educator-governed debate practice.'
  );

  const visionText = cleanTextOrFallback(
    settings?.vision,
    'Every learner develops the clarity, confidence, and critical reasoning to participate thoughtfully in classrooms and civic life.'
  );
  const missionText = cleanTextOrFallback(
    settings?.mission,
    'Design calm, human-governed communication tools that pair evidence-based pedagogy with strict youth privacy and school oversight.'
  );

  const visibleFaqs = faqs.filter((f) => !isPlaceholderValue(f.question) && !isPlaceholderValue(f.answer));
  const activeTab = LEARNING_HIGHLIGHTS.find((t) => t.id === activeTabId) || LEARNING_HIGHLIGHTS[0];

  return (
    <PublicSiteShell settings={settings}>
      <div className="space-y-20 pb-8">
        {/* 1. Hero Section */}
        <section className="bg-white border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigoStudio-50 border border-indigoStudio-100 text-indigoStudio-700 text-xs font-semibold">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                {brandName} &bull; Education Technology &amp; K-12 Oracy
              </span>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-navy-900">
                {tagline}
              </h1>

              <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
                {heroSummary}
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/services"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm shadow-sm transition"
                >
                  Explore Services
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-navy-900 font-semibold text-sm transition"
                >
                  Contact Our Team
                </Link>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-bold text-navy-900">Looking for the Voxora Classroom Portal?</p>
                  <p className="text-slate-500">Access Student Practice Studio, Teacher Console, or School Admin.</p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/login"
                    className="px-3.5 py-2 rounded-xl bg-indigoStudio-600 text-white text-xs font-semibold hover:bg-indigoStudio-700 transition"
                  >
                    Student Login
                  </Link>
                  <Link
                    href="/signup?role=student"
                    className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-navy-900 text-xs font-semibold hover:bg-slate-100 transition"
                  >
                    Join Class Code
                  </Link>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Typed fallback always included
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Tenant-isolated K-12 governance
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  WCAG 2.2 AA aligned
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-xl shadow-slate-200/70">
                <SafeCmsImage
                  src={heroMedia}
                  fallbackSrc="/images/hero-studio.jpg"
                  alt="Students collaborating in a Voxora speaking and debate session"
                  className="w-full h-[320px] sm:h-[420px] object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. About / Mission Preview */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
                About {brandName}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
                Purpose-built digital products for calm, measurable communication growth
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{missionText}</p>
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigoStudio-700 hover:underline"
              >
                Read more about {brandName}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="lg:col-span-5 grid gap-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">Our Vision</p>
                <p className="text-sm text-slate-700 leading-relaxed">{visionText}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">Human Oversight</p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  Educators retain full control over curriculum visibility, rubric feedback, and student support.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Published Services Preview */}
        {services.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
                  Solutions &amp; Offerings
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 mt-1">
                  Services &amp; Educational Platforms
                </h2>
              </div>
              <Link href="/services" className="text-sm font-semibold text-indigoStudio-700 hover:underline inline-flex items-center gap-1">
                View all services <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {services.slice(0, 6).map((svc) => (
                <article
                  key={svc._id}
                  className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                      <SafeCmsImage
                        src={svc.mediaUrl}
                        fallbackSrc="/images/service-voxora-studio.jpg"
                        alt={svc.title}
                      />
                    </div>
                    <div className="p-6 space-y-3">
                      <span className="inline-flex rounded-full bg-indigoStudio-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigoStudio-700">
                        {svc.category}
                      </span>
                      <h3 className="text-lg font-bold text-navy-900">{svc.title}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{svc.shortSummary}</p>
                    </div>
                  </div>
                  <div className="px-6 pb-6 flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-xs font-medium text-slate-500 truncate max-w-[60%]">
                      {isPlaceholderValue(svc.pricingLabel) ? 'Institutional licensing' : svc.pricingLabel}
                    </span>
                    <Link
                      href={svc.ctaHref || '/services'}
                      className="text-xs font-semibold text-indigoStudio-700 hover:underline inline-flex items-center gap-1"
                    >
                      {svc.ctaLabel || 'Explore'} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* 4. Learning Platform Highlights */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
                Flagship Product · Voxora Studio
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
                Voxora Studio: K-12 Speaking, Argumentation &amp; Debate
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
                Built by Tavlori for Grades 5–12 classrooms—combining low-pressure rehearsal, five-part argument mapping, bounded AI debate sparring, and school-level governance.
              </p>
            </div>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Platform capabilities">
              {LEARNING_HIGHLIGHTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTabId === item.id}
                  onClick={() => setActiveTabId(item.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTabId === item.id
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="inline-flex rounded-full bg-indigoStudio-50 px-3 py-1 text-xs font-semibold text-indigoStudio-700">
                {activeTab.badge}
              </span>
              <h3 className="text-xl sm:text-2xl font-bold text-navy-900">{activeTab.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{activeTab.description}</p>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
                {activeTab.bullets.map((b, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-slate-200 aspect-[16/10] bg-slate-100">
              <SafeCmsImage src={activeTab.image} fallbackSrc={activeTab.fallbackImage} alt={activeTab.title} />
            </div>
          </div>
        </section>

        {/* 5. Published Blog / Insights Preview (only when published posts exist) */}
        {posts.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
                  Journal &amp; Announcements
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 mt-1">
                  Latest Insights from {brandName}
                </h2>
              </div>
              <Link href="/blog" className="text-sm font-semibold text-indigoStudio-700 hover:underline inline-flex items-center gap-1">
                All insights <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                    <div className="p-6 space-y-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigoStudio-700">
                        {post.category}
                      </span>
                      <h3 className="text-lg font-bold text-navy-900 group-hover:text-indigoStudio-700 transition">
                        {post.title}
                      </h3>
                      <p className="text-sm text-slate-600 line-clamp-3">{post.excerpt}</p>
                    </div>
                  </div>
                  <div className="px-6 pb-5 text-xs font-semibold text-slate-500">
                    By {post.authorName}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 6. Published Partners & Testimonials (only when verified records are published) */}
        {(clients.length > 0 || testimonials.length > 0) && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            {clients.length > 0 && (
              <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-xl font-bold text-navy-900">
                    <Building2 className="h-5 w-5 text-indigoStudio-600" aria-hidden="true" />
                    Clients &amp; Strategic Partners
                  </h2>
                  <Link href="/clients" className="text-xs font-semibold text-indigoStudio-700 hover:underline">
                    View directory &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {clients.slice(0, 4).map((c) => (
                    <div key={c._id} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-2">
                      {c.logoUrl && (
                        <div className="h-10 flex items-center">
                          <SafeCmsImage src={c.logoUrl} alt={`${c.name} logo`} className="h-8 w-auto object-contain" />
                        </div>
                      )}
                      <p className="font-bold text-sm text-navy-900">{c.name}</p>
                      <p className="text-xs text-slate-500 capitalize">
                        {c.relationshipType}{c.industry ? ` • ${c.industry}` : ''}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">{c.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {testimonials.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-xl font-bold text-navy-900">
                    <MessageSquareQuote className="h-5 w-5 text-indigoStudio-600" aria-hidden="true" />
                    Educator &amp; Partner Reviews
                  </h2>
                  <Link href="/testimonials" className="text-xs font-semibold text-indigoStudio-700 hover:underline">
                    All reviews &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {testimonials.slice(0, 3).map((t) => (
                    <blockquote key={t._id} className="rounded-3xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs">
                      <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                      <footer className="text-xs">
                        <p className="font-bold text-navy-900">{t.authorName}</p>
                        <p className="text-slate-500">{t.authorRole} &bull; {t.organization}</p>
                      </footer>
                    </blockquote>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 7. FAQ Preview */}
        {visibleFaqs.length > 0 && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">Support</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 mt-1">
                  Frequently Asked Questions
                </h2>
              </div>
              <Link href="/faqs" className="text-sm font-semibold text-indigoStudio-700 hover:underline">
                View all FAQs &rarr;
              </Link>
            </div>
            <div className="space-y-3">
              {visibleFaqs.slice(0, 4).map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq._id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 font-semibold text-sm text-navy-900 hover:bg-slate-50 transition"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 8. Bottom Corporate + K-12 Portal CTA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl bg-navy-900 text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                Partner with {brandName}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold">
                Ready to discuss school pilots, partnerships, or careers?
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                Connect with the {brandName} team directly through our enquiry form, explore open roles, or launch Voxora Studio for your classroom.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-navy-900 text-xs sm:text-sm font-semibold hover:bg-slate-100 transition"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Contact Us
              </Link>
              <Link
                href="/careers"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-600 text-white text-xs sm:text-sm font-semibold hover:bg-navy-800 transition"
              >
                <Briefcase className="h-4 w-4" aria-hidden="true" />
                Careers
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigoStudio-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigoStudio-700 transition"
              >
                K-12 Sign Up
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PublicSiteShell>
  );
}

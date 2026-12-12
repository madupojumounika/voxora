'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  GraduationCap,
  Layers,
  Lock,
  Mic,
  ShieldCheck,
  Users,
} from 'lucide-react';

const LEARNING_LOOP = [
  { step: '01 · Prepare', desc: 'Review the grade-band prompt, optional 3-bullet scaffold, and calm countdown timer.' },
  { step: '02 · Practise', desc: 'Record with your microphone or switch seamlessly to the non-voice typed editor.' },
  { step: '03 · Review', desc: 'Read transcript-backed coaching across 6 dimensions—no opaque overall scores.' },
  { step: '04 · Improve', desc: 'Select one clear, achievable target grounded in your own spoken or written words.' },
  { step: '05 · Repeat', desc: 'Retry immediately and track steady per-dimension growth over time.' },
];

const SHOWCASE_TABS = [
  {
    id: 'speaking',
    label: 'Speaking Arena',
    badge: 'Low-Pressure Oracy',
    title: 'Impromptu speaking rehearsal without live-audience anxiety',
    description:
      'Students choose an approved grade-band prompt, organize thoughts with an optional 3-bullet scaffold, record via browser microphone (or switch cleanly to Typed Fallback), and verify their transcript before evaluation.',
    bullets: [
      'Configurable preparation timer with early-start & scaffold toggle',
      'Private encrypted audio storage with 1–90 day school retention policy',
      'Delivery metrics kept strictly separate—typed mode marked Not Assessed without penalty',
    ],
    image: '/images/speaking-arena.jpg',
    fallbackImage: '/images/speaking-arena.svg',
    alt: 'Student wearing headphones speaking into a microphone during practice',
  },
  {
    id: 'argument',
    label: 'Argument Lab',
    badge: 'Structured Reasoning',
    title: 'Turn scattered ideas into logical five-part arguments',
    description:
      'Learners build Claim, Supporting Reason, Concrete Evidence, Likely Counterargument, and Rebuttal in guided cards with automatic readiness checks and live auto-save—then carry their notes straight into Debate Practice.',
    bullets: [
      'Real-time readiness hints catch unsupported claims or missing rebuttals',
      'Continuous auto-save and local recovery buffer prevent lost student work',
      'One-click launch into AI Debate Room with collapsible argument notes',
    ],
    image: '/images/hero-studio.jpg',
    fallbackImage: '/images/hero-studio.svg',
    alt: 'Students preparing structured arguments in a sunlit classroom',
  },
  {
    id: 'debate',
    label: 'Bounded AI Debate',
    badge: 'Side-Consistent Sparring',
    title: 'Turn-based 1-on-1 debate against a respectful practice partner',
    description:
      'Students select Affirmative or Negative on an approved classroom motion and spar across 2–4 structured turns. The AI responds directly to the student’s latest argument and never switches sides or acts as a personal companion.',
    bullets: [
      'Dual-layer Tier 1–4 input and output safety moderation',
      'Collapsible Argument Lab notes drawer beside the turn feed',
      'Persistent red-bordered Safe Exit button accessible on every turn',
    ],
    image: '/images/ai-debate.jpg',
    fallbackImage: '/images/ai-debate.svg',
    alt: 'Students engaged in a structured classroom debate around a library table',
  },
  {
    id: 'governance',
    label: 'Teacher & Admin Consoles',
    badge: 'Human Oversight & Privacy',
    title: 'Educators stay in control while administrators govern tenant safety',
    description:
      'Teachers create classes with rotating invite codes, assign grade-filtered tasks, listen to private recordings, and add coaching notes or rubric overrides while preserving original automated feedback.',
    bullets: [
      'Tenant-scoped School Console & global Platform Admin Console',
      'Immutable PII-redacted audit logs and one-click CSV compliance exports',
      'Guardian/school consent gating and verifiable data deletion purge',
    ],
    image: '/images/teacher-admin.jpg',
    fallbackImage: '/images/teacher-admin.svg',
    alt: 'Teacher and school administrator reviewing student progress together',
  },
];

const GRADE_BANDS = [
  {
    name: 'Upper Primary',
    ages: 'Grades 5–6 · Ages 9–11',
    accent: 'border-t-emerald-600',
    details:
      'Concrete everyday topics, 30–60s prep timers, sentence starters, 2-turn guided exchange, and plain, encouraging coaching feedback.',
  },
  {
    name: 'Lower Secondary',
    ages: 'Grades 7–9 · Ages 12–14',
    accent: 'border-t-indigoStudio-600',
    details:
      'Community and technology dilemmas, 3-turn structured debate (Opening, Rebuttal, Closing), and Claim-Reason-Evidence-Rebuttal mapping.',
  },
  {
    name: 'Upper Secondary',
    ages: 'Grades 10–12 · Ages 15–18',
    accent: 'border-t-amber-600',
    details:
      'Policy, economics, and global affairs motions, 4-turn formal debate with clash analysis, trade-off weighing, and analytical rubrics.',
  },
];

const FAQS = [
  {
    q: 'Does the AI write speeches for students or assign a single percentage grade?',
    a: 'No. Following our Learning-Before-Scoring principle, the platform scaffolds thinking and gives formative, transcript-backed feedback across 6 separate dimensions. Vocal Delivery indicators are never merged into Reasoning scores.',
  },
  {
    q: 'What happens if a student does not have a microphone or denies mic permission?',
    a: 'Speaking Arena and AI Debate provide a full non-blocking Typed Fallback editor. Vocal Delivery is marked "Not Assessed" with zero penalty.',
  },
  {
    q: 'How are student voice recordings protected and retained?',
    a: 'Recordings are consent-gated, stored privately per school tenant, accessible only to the student and their enrolled class teacher, and automatically purged according to the school’s 1–90 day retention policy.',
  },
  {
    q: 'Can schools customize grade labels, locales, and approved debate topics?',
    a: 'Yes. School Administrators configure local grade labels (such as Year 7, Class 8, or Grade 8), locale/timezone, retention days, and school-level topic visibility from the School Console.',
  },
];

export default function LandingPage() {
  const [activeTabId, setActiveTabId] = useState<'speaking' | 'argument' | 'debate' | 'governance'>('speaking');
  const [openFaq, setOpenFaq] = useState<number>(0);
  const activeTab = SHOWCASE_TABS.find((t) => t.id === activeTabId) || SHOWCASE_TABS[0];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-navy-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-navy-900 text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-bold text-sm sm:text-base leading-none tracking-tight text-navy-900">
                Voxora Studio
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                K-12 Public Speaking &amp; Debate
              </p>
            </div>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#platform" className="hover:text-navy-900 transition">Platform</a>
            <a href="#methodology" className="hover:text-navy-900 transition">Methodology</a>
            <a href="#grade-bands" className="hover:text-navy-900 transition">Grade Bands</a>
            <a href="#safeguarding" className="hover:text-navy-900 transition">Safeguarding</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login?tab=code"
              className="hidden sm:inline-flex px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Join Class Code
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigoStudio-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigoStudio-700 shadow-sm transition"
            >
              Sign In
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="space-y-24 pb-24">
        {/* Editorial Hero */}
        <section className="bg-white border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold">
                <Award className="h-3.5 w-3.5 text-indigoStudio-600" aria-hidden="true" />
                International Classroom Oracy Platform · Grades 5–12
              </span>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-navy-900">
                Think clearly. Speak purposefully. Defend ideas respectfully.
              </h1>
              <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
                A calm, educator-governed studio where students rehearse impromptu speeches, map
                structured arguments, and debate a bounded practice partner—while teachers keep full
                oversight of rubrics and feedback.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm shadow-sm transition"
                >
                  Enter Practice Studio
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login?tab=code"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-navy-900 font-semibold text-sm transition"
                >
                  Join with Class Code
                </Link>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Typed fallback always included
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  COPPA, FERPA, GDPR &amp; DPDP aligned
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  WCAG 2.2 AA accessible
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-xl shadow-slate-200/70">
                <img
                  src="/images/hero-studio.jpg"
                  onError={(e) => {
                    e.currentTarget.src = '/images/hero-studio.svg';
                  }}
                  alt="Student speaking confidently at a classroom podium during a debate session"
                  className="w-full h-[320px] sm:h-[410px] object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Key Metrics Bar */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-12">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { value: '6 Dimensions', label: 'Delivery separated from Reasoning & Content' },
              { value: '3 Grade Bands', label: 'Adaptive scaffolding for Grades 5 through 12' },
              { value: '4 Safety Tiers', label: 'Dual-layer moderation & instant Safe Exit' },
              { value: 'Zero Rankings', label: 'Formative coaching with no public leaderboards' },
            ].map((stat) => (
              <div key={stat.value} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
                <p className="font-extrabold text-xl sm:text-2xl text-navy-900">{stat.value}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Product Showcase */}
        <section id="platform" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
              Platform Capabilities
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Built for authentic classroom speaking and debate
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Switch between modules below to inspect how students rehearse, build cases, debate safely,
              and collaborate with teachers.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SHOWCASE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTabId(t.id as 'speaking' | 'argument' | 'debate' | 'governance')}
                className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                  activeTabId === t.id
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-10 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="inline-block px-3 py-1 rounded-full bg-indigoStudio-50 text-indigoStudio-700 text-xs font-semibold">
                {activeTab.badge}
              </span>
              <h3 className="text-2xl font-bold leading-snug">{activeTab.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{activeTab.description}</p>
              <ul className="space-y-2.5 pt-1">
                {activeTab.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white text-sm font-semibold transition"
                >
                  Open {activeTab.label}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                <img
                  src={activeTab.image}
                  onError={(e) => {
                    e.currentTarget.src = activeTab.fallbackImage;
                  }}
                  alt={activeTab.alt}
                  className="w-full h-[280px] sm:h-[340px] object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Core Learning Loop */}
        <section id="methodology" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
                Pedagogical Cycle
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold">The Five-Step Learning Loop</h2>
            </div>
            <p className="text-sm text-slate-600">
              Every attempt returns quoted transcript evidence and one concrete next step.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {LEARNING_LOOP.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-2"
              >
                <p className="font-bold text-indigoStudio-700 text-sm">{item.step}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Grade Bands */}
        <section id="grade-bands" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
              Age-Appropriate by Design
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold">Three Configurable Experience Bands</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {GRADE_BANDS.map((band) => (
              <div
                key={band.name}
                className={`rounded-2xl bg-white border border-slate-200 border-t-4 ${band.accent} p-6 shadow-sm space-y-2.5`}
              >
                <span className="inline-block text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-full">
                  {band.ages}
                </span>
                <h3 className="font-bold text-lg pt-1">{band.name}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{band.details}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Stakeholder Portals */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold">Tailored Workspaces for Every Role</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: Mic,
                title: 'Students (Grades 5–12)',
                desc: 'Low-pressure practice, Argument Lab drafts, bounded sparring, and private progress history.',
              },
              {
                icon: Users,
                title: 'Teachers & Debate Coaches',
                desc: 'Create classes, rotate invite codes, assign tasks, inspect audio & transcripts, and add overrides.',
              },
              {
                icon: Layers,
                title: 'School Administrators',
                desc: 'Configure locale, 1–90 day audio retention, topic visibility, quotas, and school audit trails.',
              },
              {
                icon: BookOpen,
                title: 'Parents & Platform Safety',
                desc: 'Plain-language AI notices, verifiable consent gates, Tier 1–4 moderation, and deletion purge.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5 shadow-sm">
                  <div className="h-10 w-10 rounded-xl bg-slate-100 text-navy-900 flex items-center justify-center">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-bold text-base">{card.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Safeguarding & Interactive FAQ */}
        <section id="safeguarding" className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 rounded-3xl bg-navy-900 text-white p-8 space-y-4 shadow-md">
            <div className="inline-flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              Child-Privacy &amp; Safeguarding Commitment
            </div>
            <h2 className="text-2xl font-bold">Zero ads. Zero public rankings. Zero emotion profiling.</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Designed around COPPA, FERPA, EU GDPR, and India DPDP principles: minimal onboarding data,
              consent-gated STT/LLM endpoints, and immutable PII-redacted audit trails.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-navy-900 text-sm font-semibold hover:bg-slate-100 transition"
            >
              Explore Role Portals
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-xl font-bold mb-2">Frequently Asked Questions</h2>
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-bold text-sm text-navy-900 hover:bg-slate-50 transition"
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-navy-900">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            Voxora Studio · K-12 Public Speaking &amp; Debate
          </div>
          <p>Classroom Oracy, Structured Argumentation &amp; Bounded Debate Practice</p>
          <div className="flex gap-5 font-medium">
            <Link href="/login" className="hover:text-navy-900">Sign In</Link>
            <Link href="/login?tab=code" className="hover:text-navy-900">Join Class</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

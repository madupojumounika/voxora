'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Lock,
  Mic,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';

const LEARNING_LOOP = [
  { step: '1. Prepare', desc: 'Review prompt, grade-band scaffold, and calm countdown timer.' },
  { step: '2. Practise', desc: 'Speak with mic capture or switch seamlessly to typed mode.' },
  { step: '3. Review', desc: 'Read evidence-backed rubric coaching—never an opaque score.' },
  { step: '4. Improve', desc: 'Choose one concrete, achievable target for your next try.' },
  { step: '5. Repeat', desc: 'Retry right away and watch per-dimension growth over time.' },
];

const SHOWCASE_TABS = [
  {
    id: 'speaking',
    label: 'Speaking Arena',
    badge: 'Low-Pressure Oracy',
    title: 'Impromptu speaking rehearsal without live-audience anxiety',
    description:
      'Students pick an age-appropriate prompt, organize thoughts using an optional 3-bullet scaffold, record via browser microphone (or switch cleanly to Typed Fallback), and verify their transcript before evaluation.',
    bullets: [
      'Configurable prep timer with early-start & scaffold toggle',
      'Private encrypted audio storage with 1–90 day school retention',
      'Delivery metrics kept separate—typed mode marked Not Assessed without penalty',
    ],
    image: '/images/speaking-arena.svg',
    alt: 'Student practicing in the Speaking Arena with audio waveforms and logic cards',
    ctaHref: '/student/speaking',
  },
  {
    id: 'debate',
    label: 'Bounded AI Debate',
    badge: 'Side-Consistent Sparring',
    title: 'Turn-based 1-on-1 debate against a respectful AI partner',
    description:
      'Students choose Affirmative or Negative on an approved classroom motion and spar across 2–4 structured turns. The AI directly addresses the student’s latest point and never switches sides or acts as a companion.',
    bullets: [
      'Dual-layer Tier 1–4 input and output safety moderation',
      'Collapsible Argument Lab notes drawer alongside the turn feed',
      'Persistent red-bordered Safe Exit button on every turn',
    ],
    image: '/images/ai-debate.svg',
    alt: 'Student debating turn-by-turn against a bounded AI opponent',
    ctaHref: '/student/debate',
  },
  {
    id: 'governance',
    label: 'Teacher & Admin Consoles',
    badge: 'Human Oversight & Privacy',
    title: 'Teachers stay in control while admins govern tenant safety',
    description:
      'Educators create classes with rotating invite codes, assign grade-filtered tasks, inspect transcripts and private audio, and add coaching notes or rubric overrides while preserving original AI feedback.',
    bullets: [
      'Tenant-scoped School Console & global Platform Admin Console',
      'Immutable PII-redacted audit logs & CSV compliance exports',
      'Guardian/school consent gating & verifiable data deletion purge',
    ],
    image: '/images/teacher-admin.svg',
    alt: 'Teacher and administrator reviewing rubric breakdowns and privacy controls',
    ctaHref: '/login',
  },
];

const GRADE_BANDS = [
  {
    name: 'Upper Primary',
    ages: 'Grades 5–6 • Ages 9–11',
    accent: 'border-t-emerald-500',
    details:
      'Concrete everyday topics, 30–60s prep timers, sentence starters, 2-turn guided AI exchange, and plain, encouraging coaching language.',
  },
  {
    name: 'Lower Secondary',
    ages: 'Grades 7–9 • Ages 12–14',
    accent: 'border-t-indigoStudio-600',
    details:
      'Community and technology dilemmas, 3-turn structured debate (Opening, Rebuttal, Closing), and Claim-Reason-Evidence-Rebuttal mapping.',
  },
  {
    name: 'Upper Secondary',
    ages: 'Grades 10–12 • Ages 15–18',
    accent: 'border-t-amber-500',
    details:
      'Policy, economics, and global affairs motions, 4-turn formal debate with clash analysis, trade-off weighing, and analytical rubrics.',
  },
];

const FAQS = [
  {
    q: 'Does the AI write speeches for students or give a single percentage grade?',
    a: 'No. Following our Learning-Before-Scoring principle, AI scaffolds thinking and delivers formative, transcript-backed feedback across 6 separate dimensions. Delivery indicators are never merged into Reasoning scores.',
  },
  {
    q: 'What happens if a student has no microphone or denies mic permission?',
    a: 'Speaking Arena and AI Debate provide a full non-blocking Typed Fallback editor. Vocal Delivery is marked "Not Assessed" with zero score penalty.',
  },
  {
    q: 'How are student voice recordings protected?',
    a: 'Recordings are consent-gated, stored privately per tenant (never publicly indexed), accessible only to the student and enrolled class teacher, and auto-purged based on the school’s 1–90 day retention policy.',
  },
];

export default function LandingPage() {
  const [activeTabId, setActiveTabId] = useState<'speaking' | 'debate' | 'governance'>('speaking');
  const activeTab = SHOWCASE_TABS.find((t) => t.id === activeTabId) || SHOWCASE_TABS[0];

  return (
    <div className="min-h-screen bg-warmBg text-navy-900">
      {/* Sticky SaaS Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-navy-900 text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-bold text-sm sm:text-base leading-none tracking-tight">
                K-12 Debate Studio
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                Oracy • Argument Lab • Bounded AI
              </p>
            </div>
          </Link>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-navy-900 transition">Platform</a>
            <a href="#loop" className="hover:text-navy-900 transition">Learning Loop</a>
            <a href="#bands" className="hover:text-navy-900 transition">Grade Bands</a>
            <a href="#privacy" className="hover:text-navy-900 transition">Child Safety</a>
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

      <main className="space-y-20 pb-20">
        {/* Split SaaS Hero */}
        <section className="bg-gradient-to-b from-white to-warmBg border-b border-slate-200/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigoStudio-50 border border-indigoStudio-100 text-indigoStudio-700 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Grades 5–12 International Oracy &amp; Debate SaaS
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-navy-900">
                Think clearly. Speak purposefully. Defend ideas respectfully.
              </h1>
              <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
                A calm, school-governed practice studio where learners build speaking confidence, structure
                logical arguments, and spar with a bounded AI opponent—while teachers retain full oversight.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white font-semibold text-sm shadow-md shadow-indigo-600/20 transition"
                >
                  Launch Interactive Demo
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
                  5 Seeded Role Portals
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  COPPA / FERPA / GDPR / DPDP Ready
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  WCAG 2.2 AA Accessible
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-white border border-slate-200 p-3 shadow-xl shadow-slate-200/70">
                <img
                  src="/images/hero-studio.svg"
                  alt="K-12 Public Speaking and Debate Studio classroom rehearsal interface"
                  className="w-full h-auto rounded-2xl"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SaaS Stats Strip */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { value: '6 Dimensions', label: 'Delivery strictly separate from Reasoning' },
              { value: '3 Grade Bands', label: 'Auto-adapted scaffolding (Grades 5–12)' },
              { value: '4 Safety Tiers', label: 'Dual-layer moderation + Safe Exit' },
              { value: '100% Typed', label: 'Accessible non-voice fallback anytime' },
            ].map((stat) => (
              <div key={stat.value} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
                <p className="font-extrabold text-xl sm:text-2xl text-indigoStudio-700">{stat.value}</p>
                <p className="text-xs text-slate-600 mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Product Showcase */}
        <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
              Unified K-12 Ecosystem
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold">
              Every module built around real classroom workflows
            </h2>
            <p className="text-sm text-slate-600">
              Explore how Speaking Arena, Argument Lab, Bounded AI Debate, and Governance work together.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {SHOWCASE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTabId(t.id as 'speaking' | 'debate' | 'governance')}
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
                  Try {activeTab.label} in Demo
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <img
                src={activeTab.image}
                alt={activeTab.alt}
                className="w-full h-auto rounded-2xl border border-slate-100"
              />
            </div>
          </div>
        </section>

        {/* Core Learning Loop */}
        <section id="loop" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
                Pedagogical Cycle
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold">The Core Learning Loop</h2>
            </div>
            <p className="text-sm text-slate-600">
              Every attempt gives quoted transcript evidence and one actionable next step.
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

        {/* Experience Bands */}
        <section id="bands" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
              Age-Appropriate by Design
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold">Three Configurable Grade Bands</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {GRADE_BANDS.map((band) => (
              <div
                key={band.name}
                className={`rounded-2xl bg-white border border-slate-200 border-t-4 ${band.accent} p-6 shadow-sm space-y-2.5`}
              >
                <span className="inline-block text-xs font-semibold text-indigoStudio-700 bg-indigoStudio-50 px-2.5 py-1 rounded-full">
                  {band.ages}
                </span>
                <h3 className="font-bold text-lg pt-1">{band.name}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{band.details}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Built for Every Role */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold">Designed for Every School Stakeholder</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: Mic,
                title: 'Students (Grades 5–12)',
                desc: 'Low-pressure practice, Argument Lab drafts, bounded AI sparring, and private skill history.',
              },
              {
                icon: Users,
                title: 'Teachers & Coaches',
                desc: 'Create classes, rotate invite codes, assign tasks, inspect transcripts & audio, and override rubrics.',
              },
              {
                icon: ShieldCheck,
                title: 'School Administrators',
                desc: 'Configure locale, 1–90 day audio retention, topic visibility, quotas, and school audit trails.',
              },
              {
                icon: BookOpen,
                title: 'Parents & Platform Safety',
                desc: 'Plain-language AI transparency, verifiable consent gates, Tier 1–4 moderation, and deletion purge.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5">
                  <div className="h-10 w-10 rounded-xl bg-indigoStudio-50 text-indigoStudio-700 flex items-center justify-center">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-bold text-base">{card.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Privacy & FAQ */}
        <section id="privacy" className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 rounded-3xl bg-navy-900 text-white p-8 space-y-4">
            <div className="inline-flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              Child-Privacy &amp; AI Guardrails
            </div>
            <h2 className="text-2xl font-bold">Zero ads. Zero public rankings. Zero emotion inference.</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Built from day one around COPPA, FERPA, EU GDPR, and India DPDP principles: minimal student
              onboarding, consent-gated STT/LLM endpoints, and immutable PII-redacted audit logs.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-navy-900 text-sm font-semibold hover:bg-slate-100"
            >
              Explore Demo Consoles
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-xl font-bold mb-2">Frequently Asked Questions</h2>
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1.5">
                <h3 className="font-bold text-sm text-navy-900">{item.q}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-navy-900">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            K-12 Public Speaking &amp; Debate Studio (MVP)
          </div>
          <p>Next.js + Express.js + MongoDB • Grades 5–12 Classroom Oracy Platform</p>
          <div className="flex gap-4">
            <Link href="/login" className="hover:text-navy-900">Sign In</Link>
            <Link href="/login?tab=code" className="hover:text-navy-900">Join Class</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

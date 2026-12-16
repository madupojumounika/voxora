'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import type { AuthUser } from '@/lib/types';

type SignupRole = 'student' | 'teacher' | 'school_admin' | 'platform_admin';

interface RoleConfig {
  id: SignupRole;
  title: string;
  badge: string;
  dashboard: string;
  summary: string;
  features: string[];
  image: string;
  fallbackImage: string;
  accentRing: string;
  accentBg: string;
  accentText: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROLE_OPTIONS: RoleConfig[] = [
  {
    id: 'student',
    title: 'Student Learner',
    badge: 'Self-Signup · Class Code',
    dashboard: 'Student Practice Workspace',
    summary: 'Practise speeches, map five-part arguments, and spar in structured AI debates.',
    features: [
      'Speaking Arena with mic recording & typed fallback',
      'Argument Lab 5-part builder & Socratic readiness coach',
      '6-dimension formative feedback & private growth history',
    ],
    image: '/images/speaking-arena.jpg',
    fallbackImage: '/images/speaking-arena.svg',
    accentRing: 'border-indigoStudio-600 ring-2 ring-indigoStudio-600/20',
    accentBg: 'bg-indigoStudio-50',
    accentText: 'text-indigoStudio-700',
    icon: Mic,
  },
  {
    id: 'teacher',
    title: 'Teacher / Debate Coach',
    badge: 'Self-Signup · Educator',
    dashboard: 'Educator Studio',
    summary: 'Run classroom cohorts, assign speaking tasks, and review student recordings.',
    features: [
      'Create classes with rotating join invite codes',
      'Assign grade-band prompts & track class analytics',
      'Listen to private student audio & override rubric notes',
    ],
    image: '/images/ai-debate.jpg',
    fallbackImage: '/images/ai-debate.svg',
    accentRing: 'border-emerald-600 ring-2 ring-emerald-600/20',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    icon: Users,
  },
  {
    id: 'school_admin',
    title: 'School Administrator',
    badge: 'New School Workspace',
    dashboard: 'School Governance Workspace',
    summary: 'Provision your school tenant, set retention rules, manage staff, and export audits.',
    features: [
      'School locale, timezone & 1–90 day audio retention policy',
      'Staff & student roster, local grade mapping & topic control',
      'Quota tracking, Tier 3–4 safety alerts & CSV audit export',
    ],
    image: '/images/teacher-admin.jpg',
    fallbackImage: '/images/teacher-admin.svg',
    accentRing: 'border-amber-600 ring-2 ring-amber-600/20',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-800',
    icon: Building2,
  },
  {
    id: 'platform_admin',
    title: 'Platform Administrator',
    badge: 'Internal Provisioned Only',
    dashboard: 'Global Platform Operations',
    summary: 'Global multi-tenant oversight, moderation queue, rubric versions, and system health.',
    features: [
      'Approve & manage tenant schools across regions',
      'Tier 1–4 moderation queue, escalation & session revocation',
      'Versioned Rubric Manager, global quotas & retention purge',
    ],
    image: '/images/hero-studio.jpg',
    fallbackImage: '/images/hero-studio.svg',
    accentRing: 'border-slate-800 ring-2 ring-slate-800/20',
    accentBg: 'bg-slate-100',
    accentText: 'text-slate-800',
    icon: ShieldCheck,
  },
];

function routeForUser(user: AuthUser): string {
  if (user.role === 'student') return user.onboardingCompleted ? '/student' : '/onboarding';
  if (user.role === 'teacher') return '/teacher/classes';
  if (user.role === 'school_admin') return '/admin/school';
  return '/admin/platform';
}

function SignupContent() {
  const searchParams = useSearchParams();
  const initialRoleParam = searchParams.get('role') as SignupRole | null;
  const initialRole: SignupRole =
    initialRoleParam && ['student', 'teacher', 'school_admin', 'platform_admin'].includes(initialRoleParam)
      ? initialRoleParam
      : 'student';

  const [selectedRole, setSelectedRole] = useState<SignupRole>(initialRole);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [countryCode, setCountryCode] = useState('US');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imgSrcMap, setImgSrcMap] = useState<Record<string, string>>({});

  const router = useRouter();
  const { user, loading, setSessionUser } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      router.replace(routeForUser(user));
    }
  }, [loading, user, router]);

  const activeConfig = ROLE_OPTIONS.find((r) => r.id === selectedRole) || ROLE_OPTIONS[0];
  const currentImg = imgSrcMap[activeConfig.id] || activeConfig.image;

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (selectedRole === 'platform_admin') return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          role: selectedRole,
          inviteCode: selectedRole === 'student' && inviteCode.trim() ? inviteCode.trim() : undefined,
          schoolName: selectedRole === 'school_admin' ? schoolName.trim() : undefined,
          countryCode: selectedRole === 'school_admin' ? countryCode.trim().toUpperCase() : undefined,
        }),
      });
      setSessionUser(res.user, res.token);
      router.push(routeForUser(res.user));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create account right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-navy-900">
      {/* Minimal SaaS Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-navy-900 text-white flex items-center justify-center">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="font-bold text-sm sm:text-base tracking-tight block leading-none">
                Voxora Studio
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                Workspace Onboarding
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3 text-xs sm:text-sm">
            <span className="hidden sm:inline text-slate-500">Already have an account?</span>
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-navy-900 hover:bg-slate-50 transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
            Create Your Voxora Workspace
          </p>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-navy-900">
            Select your role to launch the right studio
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Every Voxora workspace is tailored to its educational role—from student speaking practice to school-wide governance.
          </p>
        </div>

        {/* 4-Card SaaS Role Selector */}
        <section aria-label="Platform roles and dashboards" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {ROLE_OPTIONS.map((roleOpt) => {
            const Icon = roleOpt.icon;
            const active = selectedRole === roleOpt.id;
            return (
              <button
                key={roleOpt.id}
                type="button"
                onClick={() => {
                  setSelectedRole(roleOpt.id);
                  setError(null);
                }}
                className={`text-left rounded-2xl border bg-white p-4 transition flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigoStudio-600 ${
                  active ? roleOpt.accentRing : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`h-9 w-9 rounded-xl flex items-center justify-center ${roleOpt.accentBg} ${roleOpt.accentText}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${roleOpt.accentBg} ${roleOpt.accentText}`}>
                      {roleOpt.badge}
                    </span>
                  </div>
                  <div>
                    <h2 className="font-bold text-sm text-navy-900">{roleOpt.title}</h2>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{roleOpt.summary}</p>
                  </div>
                </div>
                <p className="text-[11px] font-medium text-slate-500 pt-2 border-t border-slate-100">
                  {roleOpt.dashboard}
                </p>
              </button>
            );
          })}
        </section>

        {/* Bottom 2-Column Workspace Form + Role Preview */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form / Access Card */}
          <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
            {selectedRole === 'platform_admin' ? (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <span className="h-11 w-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center">
                    <Lock className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-navy-900">Global Platform Operations</h2>
                    <p className="text-xs text-slate-500">Restricted Enterprise Administration</p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 leading-relaxed space-y-2">
                  <p>
                    For multi-tenant security and child-safety compliance, <strong>Platform Administrator</strong> accounts cannot be created via public self-signup.
                  </p>
                  <p className="text-xs text-slate-500">
                    Authorized global reviewers and platform operators should sign in directly using their provisioned credentials.
                  </p>
                </div>

                <Link
                  href="/login?role=platform_admin"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm transition"
                >
                  Continue to Platform Sign In
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-navy-900">
                    Register as {activeConfig.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{activeConfig.dashboard}</p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs sm:text-sm text-rose-800 flex items-start gap-2"
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                {selectedRole === 'school_admin' && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-3">
                      <label htmlFor="signup-school" className="block text-xs font-semibold text-slate-700 mb-1">
                        School or Institution Name
                      </label>
                      <input
                        id="signup-school"
                        type="text"
                        required
                        placeholder="e.g. Riverdale Preparatory School"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="signup-country" className="block text-xs font-semibold text-slate-700 mb-1">
                        Country Code
                      </label>
                      <input
                        id="signup-country"
                        type="text"
                        required
                        maxLength={2}
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm uppercase text-center"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="signup-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    {selectedRole === 'school_admin' ? 'Administrator Full Name' : 'Display Name'}
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    placeholder={selectedRole === 'student' ? 'e.g. Maya L.' : 'e.g. Dr. Jordan Lee'}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                {selectedRole === 'student' && (
                  <div>
                    <label htmlFor="signup-code" className="block text-xs font-semibold text-slate-700 mb-1">
                      Class Invite Code (from your Teacher — optional for open practice)
                    </label>
                    <input
                      id="signup-code"
                      type="text"
                      placeholder="e.g. K12-8A2F"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase font-mono placeholder:normal-case placeholder:font-sans"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="signup-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    Institutional / School Email
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="name@school.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="signup-password" className="block text-xs font-semibold text-slate-700 mb-1">
                    Password (minimum 6 characters)
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Create a secure password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 pl-3.5 pr-10 py-2.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white font-semibold text-sm shadow-xs transition disabled:opacity-60"
                >
                  {submitting
                    ? 'Setting up your workspace...'
                    : selectedRole === 'school_admin'
                      ? 'Create School Workspace & Continue'
                      : 'Create Account & Launch Studio'}
                  {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </button>
              </form>
            )}
          </div>

          {/* Right Dynamic Role & Dashboard Spotlight */}
          <div className="lg:col-span-6 rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="aspect-[16/9] w-full bg-slate-100 relative overflow-hidden">
              <img
                src={currentImg}
                alt={`${activeConfig.title} workspace visual`}
                onError={() =>
                  setImgSrcMap((prev) => ({ ...prev, [activeConfig.id]: activeConfig.fallbackImage }))
                }
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent flex items-end p-6">
                <div className="text-white space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                    {activeConfig.dashboard}
                  </span>
                  <h3 className="text-xl font-bold">{activeConfig.title} Capabilities</h3>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600">{activeConfig.summary}</p>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {activeConfig.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">Loading workspace registration...</div>}>
      <SignupContent />
    </Suspense>
  );
}

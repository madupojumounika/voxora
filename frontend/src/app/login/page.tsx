'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  HelpCircle,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { getDefaultDashboardRoute, type AuthUser } from '@/lib/types';

type PortalRole = 'student' | 'teacher' | 'school_admin' | 'content_admin' | 'platform_admin';

const PORTALS: Array<{
  id: PortalRole;
  label: string;
  headline: string;
  description: string;
  image: string;
  fallbackImage: string;
  badgeColor: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'student',
    label: 'Student',
    headline: 'Student Practice Studio',
    description: 'Rehearse impromptu speeches, organize five-part arguments, and debate respectfully.',
    image: '/images/speaking-arena.jpg',
    fallbackImage: '/images/speaking-arena.svg',
    badgeColor: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30',
    icon: Mic,
  },
  {
    id: 'teacher',
    label: 'Teacher',
    headline: 'Educator Coaching Workspace',
    description: 'Manage rosters, assign speaking prompts, review audio, and annotate feedback.',
    image: '/images/service-teacher-governance.jpg',
    fallbackImage: '/images/teacher-admin.svg',
    badgeColor: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
    icon: Users,
  },
  {
    id: 'school_admin',
    label: 'School Admin',
    headline: 'School Governance Workspace',
    description: 'Configure retention policies, grade mappings, staff rosters, quotas, and audit logs.',
    image: '/images/service-institutional.jpg',
    fallbackImage: '/images/teacher-admin.svg',
    badgeColor: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
    icon: Building2,
  },
  {
    id: 'content_admin',
    label: 'Content Admin',
    headline: 'Tavlori Website CMS',
    description: 'Manage corporate pages, services, blog insights, media assets, careers, and enquiries.',
    image: '/images/portal-cms-admin.jpg',
    fallbackImage: '/images/hero-studio.svg',
    badgeColor: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
    icon: FileText,
  },
  {
    id: 'platform_admin',
    label: 'Platform Admin',
    headline: 'Global Platform Operations',
    description: 'Oversee school tenants, safety moderation tiers, immutable rubrics, and system health.',
    image: '/images/hero-studio.jpg',
    fallbackImage: '/images/hero-studio.svg',
    badgeColor: 'bg-rose-500/20 text-rose-200 border-rose-400/30',
    icon: ShieldCheck,
  },
];

function routeForUser(user: AuthUser): string {
  return getDefaultDashboardRoute(user);
}

function LoginContent() {
  const searchParams = useSearchParams();
  const initialRoleParam = searchParams.get('role') as PortalRole | null;
  const legacyTab = searchParams.get('tab');

  const [selectedPortal, setSelectedPortal] = useState<PortalRole>(
    initialRoleParam &&
      ['student', 'teacher', 'school_admin', 'content_admin', 'platform_admin'].includes(initialRoleParam)
      ? initialRoleParam
      : 'student'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [healthStatus, setHealthStatus] = useState<'checking' | 'ready' | 'degraded'>('checking');
  const [imgFallbacks, setImgFallbacks] = useState<Record<string, string>>({});

  const router = useRouter();
  const { user, loading, setSessionUser } = useAuth();

  useEffect(() => {
    if (legacyTab === 'code') {
      router.replace('/signup?role=student');
    }
  }, [legacyTab, router]);

  useEffect(() => {
    if (!loading && user) {
      router.replace(routeForUser(user));
    }
  }, [loading, user, router]);

  useEffect(() => {
    fetch('/api/v1/health')
      .then(async (r) => {
        if (!r.ok) {
          setHealthStatus('degraded');
          return;
        }
        const data = (await r.json().catch(() => ({}))) as { db?: string };
        setHealthStatus(data.db === 'connected' ? 'ready' : 'degraded');
      })
      .catch(() => setHealthStatus('degraded'));
  }, []);

  const activePortal = PORTALS.find((p) => p.id === selectedPortal) || PORTALS[0];
  const portalImg = imgFallbacks[activePortal.id] || activePortal.image;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setSessionUser(res.user, res.token);
      router.push(routeForUser(res.user));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to sign in right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Clean Sign-In Column */}
      <main className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-navy-900 text-white flex items-center justify-center">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-bold text-base text-navy-900">Voxora Studio</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-navy-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
        </div>

        <div className="w-full max-w-md mx-auto py-8 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
              Account Sign In
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-navy-900">
              Welcome back
            </h1>
            <p className="text-sm text-slate-500">
              Sign in with your school email—you&apos;ll be routed automatically to your assigned dashboard.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs sm:text-sm text-rose-800 flex items-start gap-2"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Institutional Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                placeholder="name@school.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigoStudio-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowHelp((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigoStudio-700 hover:underline"
                >
                  <HelpCircle className="h-3 w-3" aria-hidden="true" />
                  Need help signing in?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 pl-3.5 pr-10 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigoStudio-600"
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

            {showHelp && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 leading-relaxed">
                Your school manages institutional accounts and password resets. Ask your teacher for an updated Class Invite Code or contact your School Administrator.
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white font-semibold text-sm shadow-xs transition disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
              {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-navy-900">New to Voxora Studio?</p>
              <p className="text-[11px] text-slate-500">
                Join as a Student, Teacher, or register a new School workspace.
              </p>
            </div>
            <Link
              href="/signup"
              className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition"
            >
              Create Account
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Role-based tenant isolation</span>
          {healthStatus === 'ready' ? (
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Platform Online
            </span>
          ) : healthStatus === 'degraded' ? (
            <span className="text-amber-700 font-medium">Service Connecting</span>
          ) : (
            <span>Checking status...</span>
          )}
        </div>
      </main>

      {/* Right Dark Interactive Role & Dashboard Showcase */}
      <aside className="lg:col-span-6 bg-slate-950 text-white p-6 sm:p-10 lg:p-14 flex flex-col justify-between gap-6">
        <div className="space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
              Platform Dashboards by Role
            </p>
            <h2 className="text-xl sm:text-2xl font-bold">
              One sign-in. Tailored workspaces for every school role.
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="tablist" aria-label="Preview role dashboards">
            {PORTALS.map((portal) => {
              const Icon = portal.icon;
              const active = selectedPortal === portal.id;
              return (
                <button
                  key={portal.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedPortal(portal.id)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition flex items-center gap-2 ${
                    active
                      ? 'bg-white text-slate-950 border-white'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{portal.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-800 bg-slate-900 overflow-hidden shadow-xl">
          <div className="aspect-[16/10] w-full relative overflow-hidden">
            <img
              src={portalImg}
              alt={`${activePortal.headline} preview`}
              onError={() =>
                setImgFallbacks((prev) => ({ ...prev, [activePortal.id]: activePortal.fallbackImage }))
              }
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2">
              <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${activePortal.badgeColor}`}>
                {activePortal.label} Workspace
              </span>
            </div>
          </div>
          <div className="p-6 space-y-2">
            <h3 className="text-lg font-bold text-white">{activePortal.headline}</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{activePortal.description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 border-t border-slate-800 pt-4">
          <span>Students &bull; Teachers &bull; School Admins &bull; Platform Operations</span>
          <Link href="/signup" className="text-indigo-300 hover:text-white font-semibold">
            View all signup options &rarr;
          </Link>
        </div>
      </aside>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-white text-sm text-slate-500">Loading sign-in...</div>}>
      <LoginContent />
    </Suspense>
  );
}

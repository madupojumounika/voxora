'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, GraduationCap, KeyRound, ShieldAlert, UserCheck } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import type { AuthUser } from '@/lib/types';

const DEMO_USERS = [
  {
    label: 'Student (Consent Granted)',
    email: 'student@k12studio.edu',
    role: 'Grade 8 • Maya Lin',
  },
  {
    label: 'Student (Needs Onboarding/Consent)',
    email: 'student.pending@k12studio.edu',
    role: 'Grade 5–6 • Leo Patel',
  },
  {
    label: 'Teacher / Debate Coach',
    email: 'teacher@k12studio.edu',
    role: 'Ms. Elena Carter',
  },
  {
    label: 'School Administrator',
    email: 'schooladmin@k12studio.edu',
    role: 'Principal David Brooks',
  },
  {
    label: 'Platform Administrator',
    email: 'platformadmin@k12studio.edu',
    role: 'Global Safety & Rubrics',
  },
];

function LoginContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'code' ? 'register' : 'login';

  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [email, setEmail] = useState('student@k12studio.edu');
  const [password, setPassword] = useState('DemoPass123!');
  const [displayName, setDisplayName] = useState('');
  const [inviteCode, setInviteCode] = useState('K12-DEBATE');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [healthStatus, setHealthStatus] = useState<'checking' | 'ready' | 'db_down' | 'api_down'>('checking');

  const router = useRouter();
  const { setSessionUser } = useAuth();

  useEffect(() => {
    fetch('/api/v1/health')
      .then(async (r) => {
        if (!r.ok) {
          setHealthStatus('api_down');
          return;
        }
        const data = (await r.json().catch(() => ({}))) as { db?: string };
        setHealthStatus(data.db === 'connected' ? 'ready' : 'db_down');
      })
      .catch(() => setHealthStatus('api_down'));
  }, []);

  function routeForUser(user: AuthUser) {
    if (user.role === 'student') {
      return user.onboardingCompleted ? '/student' : '/onboarding';
    }
    if (user.role === 'teacher') return '/teacher/classes';
    if (user.role === 'school_admin') return '/admin/school';
    return '/admin/platform';
  }

  async function handleLogin(loginEmail: string, loginPass: string) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      setSessionUser(res.user, res.token);
      router.push(routeForUser(res.user));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          displayName,
          role,
          inviteCode: role === 'student' ? inviteCode : undefined,
        }),
      });
      setSessionUser(res.user, res.token);
      router.push(routeForUser(res.user));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-warmBg flex flex-col justify-center py-10 px-4">
      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Main Auth Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <span className="h-9 w-9 rounded-xl bg-navy-900 text-white flex items-center justify-center">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-bold text-base">Voxora Studio</span>
            </Link>
            <span className="text-xs font-medium text-slate-500">
              {healthStatus === 'ready' && (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  API &amp; DB Ready
                </span>
              )}
              {healthStatus === 'db_down' && (
                <span className="text-rose-700 font-semibold">MongoDB Disconnected</span>
              )}
              {healthStatus === 'api_down' && (
                <span className="text-rose-700 font-semibold">Backend Port 5000 Offline</span>
              )}
              {healthStatus === 'checking' && 'Checking server...'}
            </span>
          </div>

          {healthStatus === 'db_down' && (
            <div role="alert" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              Backend API is online, but <strong>MongoDB is not connected</strong>. Start your local MongoDB service or verify <code>MONGODB_URI</code> in <code>backend/.env</code>.
            </div>
          )}

          {healthStatus === 'api_down' && (
            <div role="alert" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              Cannot reach the Express backend on <code>http://localhost:5000</code>. Start it with <code>cd backend; npm run dev</code>.
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`py-2 rounded-lg text-sm font-semibold transition ${
                tab === 'login' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setEmail('');
                setPassword('');
                setError(null);
              }}
              className={`py-2 rounded-lg text-sm font-semibold transition ${
                tab === 'register' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Join with Class Code
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800 flex items-start gap-2"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {tab === 'login' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLogin(email, password);
              }}
              className="space-y-4"
            >
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1">
                  School Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white font-semibold text-sm disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Display Name (no unnecessary PII needed)
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  placeholder="e.g. Jordan K."
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-role" className="block text-sm font-medium text-slate-700 mb-1">
                    Role
                  </label>
                  <select
                    id="reg-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'student' | 'teacher')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                  </select>
                </div>
                {role === 'student' && (
                  <div>
                    <label htmlFor="reg-code" className="block text-sm font-medium text-slate-700 mb-1">
                      Class Invite Code
                    </label>
                    <input
                      id="reg-code"
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder="K12-DEBATE"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
                    />
                  </div>
                )}
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="reg-pass" className="block text-sm font-medium text-slate-700 mb-1">
                  Password (min 6 chars)
                </label>
                <input
                  id="reg-pass"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white font-semibold text-sm disabled:opacity-60"
              >
                {submitting ? 'Creating account...' : 'Create Account & Continue'}
              </button>
            </form>
          )}
        </div>

        {/* Demo Quick Switcher */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-indigoStudio-600" aria-hidden="true" />
            <h2 className="font-bold text-base">Quick-Access School Accounts</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Select any school role below to preview its workspace (password: <code className="bg-slate-100 px-1.5 py-0.5 rounded">DemoPass123!</code>).
            Sample class invite code: <code className="bg-indigoStudio-50 text-indigoStudio-700 px-1.5 py-0.5 rounded font-semibold">K12-DEBATE</code>.
          </p>
          <div className="space-y-2">
            {DEMO_USERS.map((demo) => (
              <button
                key={demo.email}
                type="button"
                disabled={submitting}
                onClick={() => handleLogin(demo.email, 'DemoPass123!')}
                className="w-full text-left rounded-xl border border-slate-200 hover:border-indigoStudio-600 hover:bg-indigoStudio-50/50 p-3 transition flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-navy-900">{demo.label}</p>
                  <p className="text-xs text-slate-500">
                    {demo.role} • {demo.email}
                  </p>
                </div>
                <KeyRound className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading sign-in...</div>}>
      <LoginContent />
    </Suspense>
  );
}

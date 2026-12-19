'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Mic,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { GRADE_BAND_LABELS } from '@/lib/types';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const navItems = React.useMemo(() => {
    if (!user) return [];
    if (user.role === 'student') {
      return [
        { href: '/student', label: 'Studio Home', icon: LayoutDashboard },
        { href: '/student/speaking', label: 'Speaking Arena', icon: Mic },
        { href: '/student/argument-lab', label: 'Argument Lab', icon: BookOpen },
        { href: '/student/debate', label: 'AI Debate Room', icon: MessageSquare },
        { href: '/student/progress', label: 'My Progress', icon: TrendingUp },
      ];
    }
    if (user.role === 'teacher') {
      return [
        { href: '/teacher/classes', label: 'Classes & Reviews', icon: Users },
        { href: '/teacher/assignments/new', label: 'Assign Activity', icon: ClipboardList },
      ];
    }
    if (user.role === 'school_admin') {
      return [{ href: '/admin/school', label: 'School Console', icon: ShieldCheck }];
    }
    if (user.role === 'content_admin') {
      return [{ href: '/admin/cms', label: 'Website CMS', icon: FileText }];
    }
    return [
      { href: '/admin/platform', label: 'Platform Console', icon: ShieldCheck },
      { href: '/admin/cms', label: 'Website CMS', icon: FileText },
    ];
  }, [user]);

  return (
    <div className="min-h-screen flex flex-col bg-warmBg text-navy-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 bg-indigoStudio-600 text-white px-4 py-2 rounded-lg font-medium"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href={user ? (navItems[0]?.href || '/') : '/'} className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-navy-900 text-white flex items-center justify-center shadow-sm">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <span className="font-bold text-sm sm:text-base tracking-tight block leading-none">
                  Voxora Studio
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  K-12 Speaking &amp; Debate
                </span>
              </div>
            </Link>

            {user && (
              <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                        active
                          ? 'bg-indigoStudio-50 text-indigoStudio-700'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <div className="hidden sm:block text-right">
                  <p className="text-xs font-semibold text-navy-900">{user.displayName}</p>
                  <p className="text-[11px] text-slate-500 capitalize">
                    {user.role.replace('_', ' ')}
                    {user.gradeBand ? ` • ${GRADE_BAND_LABELS[user.gradeBand].split(' (')[0]}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/signup"
                  className="inline-flex items-center px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition"
                >
                  Sign Up
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center px-4 py-2 rounded-lg bg-indigoStudio-600 text-white text-sm font-semibold hover:bg-indigoStudio-700 transition"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>
        </div>

        {user && navItems.length > 1 && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-100 px-3 py-2 flex items-center gap-1 overflow-x-auto"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                    active ? 'bg-indigoStudio-50 text-indigoStudio-700' : 'text-slate-600'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}

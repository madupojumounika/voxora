'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, GraduationCap, Menu, X } from 'lucide-react';
import type { SiteSettingsDoc } from '@/components/admin/cms/cmsTypes';
import { cleanTextOrFallback, OFFICIAL_TAGLINE } from '@/lib/publicCms';

const PRIMARY_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About Us' },
  { href: '/services', label: 'Services' },
  { href: '/blog', label: 'Insights' },
  { href: '/careers', label: 'Careers' },
  { href: '/clients', label: 'Clients' },
  { href: '/testimonials', label: 'Testimonials' },
  { href: '/faqs', label: 'FAQs' },
  { href: '/contact', label: 'Contact' },
];

export function PublicSiteShell({
  settings,
  children,
}: {
  settings?: SiteSettingsDoc | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const brandName = cleanTextOrFallback(settings?.brandName, 'Tavlori');
  const tagline = cleanTextOrFallback(settings?.tagline, OFFICIAL_TAGLINE);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-navy-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 bg-indigoStudio-600 text-white px-4 py-2 rounded-lg font-medium"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="h-9 w-9 rounded-xl bg-navy-900 text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="font-bold text-sm sm:text-base leading-none tracking-tight text-navy-900 block">
                {brandName}
              </span>
              <span className="text-[11px] text-slate-500 font-medium block truncate max-w-[190px] sm:max-w-none">
                Voxora K-12 Speaking &amp; Debate
              </span>
            </div>
          </Link>

          <nav aria-label="Corporate navigation" className="hidden lg:flex items-center gap-4 text-xs xl:text-sm font-medium text-slate-600">
            {PRIMARY_LINKS.map((item) => {
              const active =
                item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-2 py-1.5 rounded-lg transition whitespace-nowrap ${
                    active
                      ? 'bg-indigoStudio-50 text-indigoStudio-700 font-semibold'
                      : 'hover:text-navy-900 hover:bg-slate-100/70'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/signup"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Sign Up
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigoStudio-600 text-white text-xs font-semibold hover:bg-indigoStudio-700 shadow-sm transition"
            >
              Student Login
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile corporate navigation"
            className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 grid grid-cols-2 gap-1.5 text-xs font-medium"
          >
            {PRIMARY_LINKS.map((item) => {
              const active =
                item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-3 py-2 rounded-xl ${
                    active ? 'bg-indigoStudio-50 text-indigoStudio-700 font-semibold' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/legal"
              onClick={() => setMobileMenuOpen(false)}
              className={`px-3 py-2 rounded-xl ${
                pathname === '/legal' ? 'bg-indigoStudio-50 text-indigoStudio-700 font-semibold' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Privacy &amp; Terms
            </Link>
            <Link
              href="/signup"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl bg-navy-900 text-white font-semibold text-center sm:hidden"
            >
              Create Account
            </Link>
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-navy-900 text-slate-300 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-white">
              <span className="h-8 w-8 rounded-lg bg-indigoStudio-600 flex items-center justify-center">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-bold text-sm">{brandName}</span>
            </div>
            <p className="text-slate-300 leading-relaxed">{tagline}</p>
            <p className="text-slate-400">
              Home of Voxora Studio — K-12 public speaking, argumentation, and debate education.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="font-bold uppercase tracking-wider text-slate-100">Company</p>
            <ul className="space-y-1.5">
              <li><Link href="/about" className="hover:text-white transition">About Us</Link></li>
              <li><Link href="/services" className="hover:text-white transition">Services &amp; Products</Link></li>
              <li><Link href="/clients" className="hover:text-white transition">Clients &amp; Partners</Link></li>
              <li><Link href="/testimonials" className="hover:text-white transition">Testimonials</Link></li>
              <li><Link href="/blog" className="hover:text-white transition">Blog &amp; Insights</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-bold uppercase tracking-wider text-slate-100">Connect &amp; Legal</p>
            <ul className="space-y-1.5">
              <li><Link href="/careers" className="hover:text-white transition">Careers</Link></li>
              <li><Link href="/contact" className="hover:text-white transition">Contact Us</Link></li>
              <li><Link href="/faqs" className="hover:text-white transition">FAQs</Link></li>
              <li><Link href="/legal" className="hover:text-white transition">Privacy Policy &amp; Terms</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-bold uppercase tracking-wider text-slate-100">Voxora K-12 Portal</p>
            <ul className="space-y-1.5">
              <li><Link href="/login" className="hover:text-white transition">Student &amp; Staff Login</Link></li>
              <li><Link href="/signup" className="hover:text-white transition">Create School / Educator Account</Link></li>
              <li><Link href="/signup?role=student" className="hover:text-white transition">Join with Class Code</Link></li>
              <li><Link href="/login?role=content_admin" className="hover:text-white transition">CMS Team Sign In</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 px-4 sm:px-6 py-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>&copy; {new Date().getFullYear()} {brandName}. All rights reserved.</span>
            <span>Public content reflects published CMS records only.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

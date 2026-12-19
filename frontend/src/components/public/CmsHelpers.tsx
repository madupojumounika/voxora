'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { CmsPageSection } from '@/components/admin/cms/cmsTypes';
import { isPlaceholderValue } from '@/lib/publicCms';

export function SafeCmsImage({
  src,
  alt,
  fallbackSrc = '/images/hero-studio.jpg',
  className = 'w-full h-full object-cover',
}: {
  src?: string | null;
  alt: string;
  fallbackSrc?: string;
  className?: string;
}) {
  const initial = src && src.trim() ? src.trim() : fallbackSrc;
  const [currentSrc, setCurrentSrc] = useState(initial);

  useEffect(() => {
    setCurrentSrc(src && src.trim() ? src.trim() : fallbackSrc);
  }, [src, fallbackSrc]);

  return (
    <img
      src={currentSrc}
      alt={alt}
      onError={() => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        }
      }}
      className={className}
    />
  );
}

export function PageHeroBanner({
  badge,
  title,
  subtitle,
  description,
  ctaLabel,
  ctaHref,
}: {
  badge: string;
  title: string;
  subtitle?: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <section className="bg-white border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-4">
        <span className="inline-flex items-center rounded-full bg-indigoStudio-50 px-3 py-1 text-xs font-semibold text-indigoStudio-700">
          {badge}
        </span>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-navy-900">
          {title}
        </h1>
        {subtitle && !isPlaceholderValue(subtitle) && (
          <p className="text-base sm:text-lg font-medium text-indigoStudio-700 max-w-3xl">{subtitle}</p>
        )}
        {description && !isPlaceholderValue(description) && (
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">{description}</p>
        )}
        {ctaLabel && ctaHref && (
          <div className="pt-2">
            <Link
              href={ctaHref}
              className="inline-flex items-center rounded-xl bg-indigoStudio-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigoStudio-700 transition shadow-sm"
            >
              {ctaLabel}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

export function RenderCmsSections({
  sections,
  skipKeys = [],
}: {
  sections: CmsPageSection[];
  skipKeys?: string[];
}) {
  const visible = (sections || [])
    .filter((s) => !skipKeys.includes(s.sectionKey))
    .filter((s) => !isPlaceholderValue(s.heading) || !isPlaceholderValue(s.body));

  if (visible.length === 0) return null;

  return (
    <div className="space-y-8">
      {visible.map((sec) => {
        const cleanBullets = (sec.bullets || []).filter((b) => !isPlaceholderValue(b));
        return (
          <section
            key={sec.sectionKey}
            className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
          >
            <div className={sec.mediaUrl ? 'lg:col-span-7 space-y-3' : 'lg:col-span-12 space-y-3'}>
              <h2 className="text-xl sm:text-2xl font-bold text-navy-900">{sec.heading}</h2>
              {sec.subheading && !isPlaceholderValue(sec.subheading) && (
                <p className="text-sm font-semibold text-indigoStudio-700">{sec.subheading}</p>
              )}
              {sec.body && !isPlaceholderValue(sec.body) && (
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-wrap">
                  {sec.body}
                </p>
              )}
              {cleanBullets.length > 0 && (
                <ul className="space-y-1.5 pt-1 text-sm text-slate-700 list-disc pl-5">
                  {cleanBullets.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
              {sec.ctaLabel && sec.ctaHref && (
                <div className="pt-2">
                  <Link
                    href={sec.ctaHref}
                    className="inline-flex items-center rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 transition"
                  >
                    {sec.ctaLabel}
                  </Link>
                </div>
              )}
            </div>
            {sec.mediaUrl && (
              <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-slate-200 aspect-[16/10] bg-slate-100">
                <SafeCmsImage src={sec.mediaUrl} alt={sec.heading} />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

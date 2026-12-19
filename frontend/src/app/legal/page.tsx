import type { Metadata } from 'next';
import { PublicSiteShell } from '@/components/public/PublicSiteShell';
import { PageHeroBanner } from '@/components/public/CmsHelpers';
import { LegalTabsClient } from '@/components/public/LegalTabsClient';
import {
  buildCorporateMetadata,
  cleanTextOrFallback,
  fetchPublicLegalDocServer,
  fetchSiteSettingsServer,
} from '@/lib/publicCms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildCorporateMetadata({
  title: 'Privacy Policy & Terms of Service',
  description: 'Review published Privacy Policy and Terms of Service documentation for Tavlori.',
  path: '/legal',
});

export default async function LegalPage() {
  const [settings, privacyDoc, termsDoc] = await Promise.all([
    fetchSiteSettingsServer(),
    fetchPublicLegalDocServer('privacy'),
    fetchPublicLegalDocServer('terms'),
  ]);

  const brandName = cleanTextOrFallback(settings?.brandName, 'Tavlori');

  return (
    <PublicSiteShell settings={settings}>
      <PageHeroBanner
        badge="Legal & Governance"
        title="Privacy Policy & Terms of Service"
        subtitle={`${brandName} Policy Publication Status`}
        description="Only formally reviewed and published legal documents appear on this page. Draft documents remain protected from public display."
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <LegalTabsClient privacyDoc={privacyDoc} termsDoc={termsDoc} serverOffline={!settings} />
      </div>
    </PublicSiteShell>
  );
}

import type { CmsPermission } from '@/lib/types';

export type CmsPermissionsMap = Record<CmsPermission, boolean>;

export interface SiteSettingsDoc {
  _id?: string;
  singletonKey: string;
  brandName: string;
  tagline: string;
  vision: string;
  mission: string;
  contactEmail: string;
  supportPhone: string;
  businessAddress: string;
  businessHours: string;
  socialLinks: {
    linkedin?: string;
    twitter?: string;
    youtube?: string;
  };
  defaultSeoTitle: string;
  defaultSeoDescription: string;
  updatedAt?: string;
}

export interface CmsPageSection {
  sectionKey: string;
  heading: string;
  subheading?: string;
  body?: string;
  bullets?: string[];
  ctaLabel?: string;
  ctaHref?: string;
  mediaUrl?: string;
  order: number;
}

export interface CmsPageDoc {
  _id: string;
  slug: string;
  title: string;
  seoTitle?: string;
  seoDescription?: string;
  status: 'draft' | 'published';
  sections: CmsPageSection[];
  publishedAt?: string | null;
  updatedAt?: string;
}

export interface ServiceDoc {
  _id: string;
  slug: string;
  title: string;
  category: string;
  shortSummary: string;
  description: string;
  features: string[];
  pricingLabel: string;
  ctaLabel: string;
  ctaHref: string;
  mediaUrl?: string;
  featured: boolean;
  order: number;
  status: 'draft' | 'published';
}

export interface BlogPostDoc {
  _id: string;
  slug: string;
  title: string;
  category: string;
  tags: string[];
  excerpt: string;
  bodyParagraphs: string[];
  coverMediaUrl?: string;
  authorName: string;
  status: 'draft' | 'published';
  publishedAt?: string | null;
  updatedAt?: string;
}

export interface CareerOpeningDoc {
  _id: string;
  slug: string;
  title: string;
  department: string;
  location: string;
  employmentType: 'full_time' | 'part_time' | 'internship' | 'contract';
  summary: string;
  responsibilities: string[];
  requirements: string[];
  status: 'draft' | 'open' | 'closed';
  createdAt?: string;
}

export interface JobApplicationDoc {
  _id: string;
  openingId:
    | string
    | {
        _id: string;
        title?: string;
        department?: string;
      }
    | null;
  applicantName: string;
  email: string;
  phone?: string;
  portfolioUrl?: string;
  coverNote?: string;
  resumeOriginalName: string;
  resumeMimeType: string;
  resumeSizeBytes: number;
  status: 'received' | 'reviewing' | 'shortlisted' | 'rejected' | 'hired';
  adminNotes?: string;
  hasResume?: boolean;
  createdAt?: string;
}

export interface ClientPartnerDoc {
  _id: string;
  name: string;
  relationshipType: 'client' | 'partner';
  logoUrl?: string;
  industry?: string;
  summary: string;
  websiteUrl?: string;
  order: number;
  status: 'draft' | 'published';
}

export interface TestimonialDoc {
  _id: string;
  authorName: string;
  authorRole: string;
  organization: string;
  quote: string;
  rating: number;
  relatedService?: string;
  avatarUrl?: string;
  featured: boolean;
  order: number;
  status: 'draft' | 'published';
}

export interface FaqDoc {
  _id: string;
  category: string;
  question: string;
  answer: string;
  order: number;
  status: 'draft' | 'published';
}

export interface LegalDoc {
  _id: string;
  docType: 'privacy' | 'terms';
  title: string;
  version: string;
  effectiveDate?: string | null;
  sections: Array<{ heading: string; body: string }>;
  status: 'draft' | 'published';
  updatedAt?: string;
}

export interface ContactEnquiryDoc {
  _id: string;
  name: string;
  email: string;
  organization?: string;
  subject: string;
  message: string;
  status: 'new' | 'in_review' | 'resolved';
  adminNote?: string;
  createdAt?: string;
}

export interface MediaAssetDoc {
  _id: string;
  title: string;
  category: 'image' | 'banner' | 'video' | 'document';
  mimeType: string;
  sizeBytes: number;
  publicUrl: string;
  altText?: string;
  createdAt?: string;
}

export interface CmsOverviewResponse {
  permissions: CmsPermissionsMap;
  settings: SiteSettingsDoc | null;
  pages: CmsPageDoc[];
  services: ServiceDoc[];
  posts: BlogPostDoc[];
  careers: CareerOpeningDoc[];
  applications: JobApplicationDoc[];
  clients: ClientPartnerDoc[];
  testimonials: TestimonialDoc[];
  faqs: FaqDoc[];
  legalDocs: LegalDoc[];
  enquiries: ContactEnquiryDoc[];
  media: MediaAssetDoc[];
}

export interface CmsConfirmConfig {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  action: () => Promise<void>;
}

export interface CmsSectionCommonProps {
  busy: boolean;
  setBusy: (b: boolean) => void;
  onSuccess: (msg: string) => Promise<void> | void;
  onError: (msg: string) => void;
  askConfirm: (cfg: CmsConfirmConfig) => void;
}

import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type PublishStatus = 'draft' | 'published';

export interface ISiteSettings extends Document {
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
  updatedBy?: Types.ObjectId | null;
}

const SiteSettingsSchema = new Schema<ISiteSettings>(
  {
    singletonKey: { type: String, required: true, unique: true, default: 'tavlori-site' },
    brandName: { type: String, required: true, default: 'Tavlori' },
    tagline: { type: String, required: true, default: '[Placeholder: Tavlori Corporate Tagline]' },
    vision: { type: String, default: '[Placeholder: Tavlori Vision Statement]' },
    mission: { type: String, default: '[Placeholder: Tavlori Mission Statement]' },
    contactEmail: { type: String, default: '[Placeholder: contact@tavlori.example]' },
    supportPhone: { type: String, default: '[Placeholder: Support Phone Number]' },
    businessAddress: { type: String, default: '[Placeholder: Verified Business Street Address]' },
    businessHours: { type: String, default: '[Placeholder: Business Support Hours]' },
    socialLinks: {
      linkedin: { type: String, default: '' },
      twitter: { type: String, default: '' },
      youtube: { type: String, default: '' },
    },
    defaultSeoTitle: { type: String, default: 'Tavlori | Technology, Learning & Digital Solutions' },
    defaultSeoDescription: {
      type: String,
      default: '[Placeholder: Approved Tavlori corporate overview and K-12 EdTech platform description.]',
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export interface IPageSection {
  sectionKey: string;
  heading: string;
  subheading?: string;
  body: string;
  bullets: string[];
  ctaLabel?: string;
  ctaHref?: string;
  mediaUrl?: string;
  order: number;
}

export interface ICmsPage extends Document {
  slug: string;
  title: string;
  seoTitle?: string;
  seoDescription?: string;
  status: PublishStatus;
  sections: IPageSection[];
  publishedAt?: Date | null;
  updatedBy?: Types.ObjectId | null;
}

const PageSectionSchema = new Schema<IPageSection>(
  {
    sectionKey: { type: String, required: true, trim: true },
    heading: { type: String, required: true, trim: true },
    subheading: { type: String, default: '' },
    body: { type: String, default: '' },
    bullets: { type: [String], default: [] },
    ctaLabel: { type: String, default: '' },
    ctaHref: { type: String, default: '' },
    mediaUrl: { type: String, default: '' },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const CmsPageSchema = new Schema<ICmsPage>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    seoTitle: { type: String, default: '' },
    seoDescription: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    sections: { type: [PageSectionSchema], default: [] },
    publishedAt: { type: Date, default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export interface IServiceItem extends Document {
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
  status: PublishStatus;
  updatedBy?: Types.ObjectId | null;
}

const ServiceItemSchema = new Schema<IServiceItem>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    shortSummary: { type: String, required: true },
    description: { type: String, required: true },
    features: { type: [String], default: [] },
    pricingLabel: { type: String, default: '[Placeholder: Contact for Pricing]' },
    ctaLabel: { type: String, default: 'Learn More' },
    ctaHref: { type: String, default: '/contact' },
    mediaUrl: { type: String, default: '' },
    featured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
ServiceItemSchema.index({ status: 1, order: 1 });

export interface IBlogPost extends Document {
  slug: string;
  title: string;
  category: string;
  tags: string[];
  excerpt: string;
  bodyParagraphs: string[];
  coverMediaUrl?: string;
  authorName: string;
  status: PublishStatus;
  publishedAt?: Date | null;
  updatedBy?: Types.ObjectId | null;
}

const BlogPostSchema = new Schema<IBlogPost>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    tags: { type: [String], default: [] },
    excerpt: { type: String, required: true },
    bodyParagraphs: { type: [String], default: [] },
    coverMediaUrl: { type: String, default: '' },
    authorName: { type: String, required: true, trim: true },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    publishedAt: { type: Date, default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
BlogPostSchema.index({ status: 1, publishedAt: -1 });

export interface ICareerOpening extends Document {
  slug: string;
  title: string;
  department: string;
  location: string;
  employmentType: 'full_time' | 'part_time' | 'internship' | 'contract';
  summary: string;
  responsibilities: string[];
  requirements: string[];
  status: 'draft' | 'open' | 'closed';
  updatedBy?: Types.ObjectId | null;
}

const CareerOpeningSchema = new Schema<ICareerOpening>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true, index: true },
    location: { type: String, required: true, trim: true },
    employmentType: {
      type: String,
      enum: ['full_time', 'part_time', 'internship', 'contract'],
      required: true,
    },
    summary: { type: String, required: true },
    responsibilities: { type: [String], default: [] },
    requirements: { type: [String], default: [] },
    status: { type: String, enum: ['draft', 'open', 'closed'], default: 'draft', index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
CareerOpeningSchema.index({ status: 1, createdAt: -1 });

export interface IJobApplication extends Document {
  openingId: Types.ObjectId;
  applicantName: string;
  email: string;
  phone?: string;
  portfolioUrl?: string;
  coverNote: string;
  resumeStorageKey: string;
  resumeOriginalName: string;
  resumeMimeType: string;
  resumeSizeBytes: number;
  status: 'received' | 'reviewing' | 'shortlisted' | 'rejected' | 'hired';
  adminNotes?: string;
}

const JobApplicationSchema = new Schema<IJobApplication>(
  {
    openingId: { type: Schema.Types.ObjectId, ref: 'CareerOpening', required: true, index: true },
    applicantName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    portfolioUrl: { type: String, default: '' },
    coverNote: { type: String, default: '' },
    resumeStorageKey: { type: String, required: true },
    resumeOriginalName: { type: String, required: true },
    resumeMimeType: { type: String, required: true },
    resumeSizeBytes: { type: Number, required: true },
    status: {
      type: String,
      enum: ['received', 'reviewing', 'shortlisted', 'rejected', 'hired'],
      default: 'received',
      index: true,
    },
    adminNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

export interface IClientPartner extends Document {
  name: string;
  relationshipType: 'client' | 'partner';
  logoUrl?: string;
  industry: string;
  summary: string;
  websiteUrl?: string;
  order: number;
  status: PublishStatus;
  updatedBy?: Types.ObjectId | null;
}

const ClientPartnerSchema = new Schema<IClientPartner>(
  {
    name: { type: String, required: true, trim: true },
    relationshipType: { type: String, enum: ['client', 'partner'], required: true, index: true },
    logoUrl: { type: String, default: '' },
    industry: { type: String, default: '' },
    summary: { type: String, required: true },
    websiteUrl: { type: String, default: '' },
    order: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
ClientPartnerSchema.index({ status: 1, relationshipType: 1, order: 1 });

export interface ITestimonial extends Document {
  authorName: string;
  authorRole: string;
  organization: string;
  quote: string;
  rating: number;
  relatedService?: string;
  avatarUrl?: string;
  featured: boolean;
  order: number;
  status: PublishStatus;
  updatedBy?: Types.ObjectId | null;
}

const TestimonialSchema = new Schema<ITestimonial>(
  {
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, required: true, trim: true },
    organization: { type: String, required: true, trim: true },
    quote: { type: String, required: true },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    relatedService: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    featured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
TestimonialSchema.index({ status: 1, featured: 1, order: 1 });

export interface IFaqItem extends Document {
  category: string;
  question: string;
  answer: string;
  order: number;
  status: PublishStatus;
  updatedBy?: Types.ObjectId | null;
}

const FaqItemSchema = new Schema<IFaqItem>(
  {
    category: { type: String, required: true, trim: true, index: true },
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true },
    order: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
FaqItemSchema.index({ status: 1, category: 1, order: 1 });

export interface ILegalDocument extends Document {
  docType: 'privacy' | 'terms';
  title: string;
  version: string;
  effectiveDate?: Date | null;
  sections: Array<{ heading: string; body: string }>;
  status: PublishStatus;
  updatedBy?: Types.ObjectId | null;
}

const LegalDocumentSchema = new Schema<ILegalDocument>(
  {
    docType: { type: String, enum: ['privacy', 'terms'], required: true, unique: true },
    title: { type: String, required: true, trim: true },
    version: { type: String, required: true, default: 'v0.1-draft' },
    effectiveDate: { type: Date, default: null },
    sections: {
      type: [
        {
          heading: { type: String, required: true },
          body: { type: String, required: true },
        },
      ],
      default: [],
    },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export interface IContactEnquiry extends Document {
  name: string;
  email: string;
  organization?: string;
  subject: string;
  message: string;
  status: 'new' | 'in_review' | 'resolved';
  adminNote?: string;
  resolvedBy?: Types.ObjectId | null;
}

const ContactEnquirySchema = new Schema<IContactEnquiry>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    organization: { type: String, default: '' },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ['new', 'in_review', 'resolved'],
      default: 'new',
      index: true,
    },
    adminNote: { type: String, default: '' },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
ContactEnquirySchema.index({ status: 1, createdAt: -1 });

export interface IMediaAsset extends Document {
  title: string;
  category: 'image' | 'banner' | 'video' | 'document';
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  publicUrl: string;
  altText: string;
  uploadedBy?: Types.ObjectId | null;
}

const MediaAssetSchema = new Schema<IMediaAsset>(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['image', 'banner', 'video', 'document'],
      required: true,
      index: true,
    },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageKey: { type: String, required: true, unique: true },
    publicUrl: { type: String, required: true },
    altText: { type: String, default: '' },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
MediaAssetSchema.index({ category: 1, createdAt: -1 });

export const SiteSettings = mongoose.model<ISiteSettings>('SiteSettings', SiteSettingsSchema);
export const CmsPage = mongoose.model<ICmsPage>('CmsPage', CmsPageSchema);
export const ServiceItem = mongoose.model<IServiceItem>('ServiceItem', ServiceItemSchema);
export const BlogPost = mongoose.model<IBlogPost>('BlogPost', BlogPostSchema);
export const CareerOpening = mongoose.model<ICareerOpening>('CareerOpening', CareerOpeningSchema);
export const JobApplication = mongoose.model<IJobApplication>('JobApplication', JobApplicationSchema);
export const ClientPartner = mongoose.model<IClientPartner>('ClientPartner', ClientPartnerSchema);
export const Testimonial = mongoose.model<ITestimonial>('Testimonial', TestimonialSchema);
export const FaqItem = mongoose.model<IFaqItem>('FaqItem', FaqItemSchema);
export const LegalDocument = mongoose.model<ILegalDocument>('LegalDocument', LegalDocumentSchema);
export const ContactEnquiry = mongoose.model<IContactEnquiry>('ContactEnquiry', ContactEnquirySchema);
export const MediaAsset = mongoose.model<IMediaAsset>('MediaAsset', MediaAssetSchema);

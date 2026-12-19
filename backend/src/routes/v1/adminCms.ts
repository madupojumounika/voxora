import { Router, type Request } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { hasCmsPermission, requireCmsPermission } from '../../middleware/cmsPermissions.js';
import { AppError } from '../../middleware/errorHandler.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import {
  BlogPost,
  CareerOpening,
  ClientPartner,
  CmsPage,
  ContactEnquiry,
  FaqItem,
  JobApplication,
  LegalDocument,
  MediaAsset,
  ServiceItem,
  SiteSettings,
  Testimonial,
} from '../../models/index.js';
import { ensureCmsSeedIfEmpty } from '../../seed/cmsSeed.js';
import { recordAuditEvent } from '../../services/auditService.js';
import {
  ALLOWED_PUBLIC_MEDIA_MIMES,
  buildPublicMediaKey,
  deletePublicMediaFile,
  deleteResumeFile,
  readResumeFile,
  savePublicMediaFile,
} from '../../services/mediaStorageService.js';
import {
  sanitizePlainText,
  sanitizeSlug,
  sanitizeStringArray,
  validateUploadedFileSignature,
} from '../../utils/cmsValidation.js';

export const adminCmsRouter = Router();

adminCmsRouter.use(requireAuth, requireRole('platform_admin', 'content_admin'));

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

async function assertPublishPermissionIfNeeded(
  req: Request,
  status: string | undefined,
  resourceId?: string,
  existingStatus?: string
): Promise<void> {
  const touchesLiveState =
    status === 'published' ||
    status === 'open' ||
    existingStatus === 'published' ||
    existingStatus === 'open';
  if (touchesLiveState && !hasCmsPermission(req, 'publish')) {
    await recordAuditEvent({
      actorId: req.auth!.userId,
      action: 'rbac.cms_permission_denied',
      resourceType: 'cms_publish',
      resourceId: resourceId || null,
      metadata: {
        requestedStatus: status || null,
        existingStatus: existingStatus || null,
        path: req.originalUrl,
      },
    });
    throw new AppError(403, 'FORBIDDEN', 'Missing required CMS permission: publish.');
  }
}

function assertObjectId(id: string, label = 'Resource'): void {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'NOT_FOUND', `${label} not found.`);
  }
}

// ---------------- OVERVIEW ----------------
adminCmsRouter.get('/overview', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const can = {
      settings: hasCmsPermission(req, 'settings'),
      pages: hasCmsPermission(req, 'pages'),
      services: hasCmsPermission(req, 'services'),
      blog: hasCmsPermission(req, 'blog'),
      careers: hasCmsPermission(req, 'careers'),
      clients: hasCmsPermission(req, 'clients'),
      testimonials: hasCmsPermission(req, 'testimonials'),
      faqs: hasCmsPermission(req, 'faqs'),
      legal: hasCmsPermission(req, 'legal'),
      enquiries: hasCmsPermission(req, 'enquiries'),
      media: hasCmsPermission(req, 'media'),
      publish: hasCmsPermission(req, 'publish'),
    };

    const [
      settings,
      pages,
      services,
      posts,
      careers,
      applications,
      clients,
      testimonials,
      faqs,
      legalDocs,
      enquiries,
      media,
    ] = await Promise.all([
      can.settings ? SiteSettings.findOne({ singletonKey: 'tavlori-site' }).lean() : Promise.resolve(null),
      can.pages ? CmsPage.find().sort({ slug: 1 }).lean() : Promise.resolve([]),
      can.services ? ServiceItem.find().sort({ order: 1, createdAt: -1 }).lean() : Promise.resolve([]),
      can.blog ? BlogPost.find().sort({ updatedAt: -1 }).lean() : Promise.resolve([]),
      can.careers ? CareerOpening.find().sort({ createdAt: -1 }).lean() : Promise.resolve([]),
      can.careers
        ? JobApplication.find()
            .populate('openingId', 'title department')
            .select('-resumeStorageKey')
            .sort({ createdAt: -1 })
            .limit(100)
            .lean()
        : Promise.resolve([]),
      can.clients ? ClientPartner.find().sort({ order: 1, createdAt: -1 }).lean() : Promise.resolve([]),
      can.testimonials ? Testimonial.find().sort({ order: 1, createdAt: -1 }).lean() : Promise.resolve([]),
      can.faqs ? FaqItem.find().sort({ category: 1, order: 1 }).lean() : Promise.resolve([]),
      can.legal ? LegalDocument.find().sort({ docType: 1 }).lean() : Promise.resolve([]),
      can.enquiries ? ContactEnquiry.find().sort({ createdAt: -1 }).limit(100).lean() : Promise.resolve([]),
      can.media ? MediaAsset.find().sort({ createdAt: -1 }).limit(100).lean() : Promise.resolve([]),
    ]);

    res.json({
      permissions: can,
      settings,
      pages,
      services,
      posts,
      careers,
      applications: applications.map((app) => ({ ...app, hasResume: true })),
      clients,
      testimonials,
      faqs,
      legalDocs,
      enquiries,
      media,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------- SITE SETTINGS ----------------
const SiteSettingsPatchSchema = z.object({
  brandName: z.string().min(2).max(80).optional(),
  tagline: z.string().min(2).max(200).optional(),
  vision: z.string().max(1000).optional(),
  mission: z.string().max(1000).optional(),
  contactEmail: z.string().max(120).optional(),
  supportPhone: z.string().max(60).optional(),
  businessAddress: z.string().max(300).optional(),
  businessHours: z.string().max(120).optional(),
  socialLinks: z
    .object({
      linkedin: z.string().max(300).optional(),
      twitter: z.string().max(300).optional(),
      youtube: z.string().max(300).optional(),
    })
    .optional(),
  defaultSeoTitle: z.string().max(160).optional(),
  defaultSeoDescription: z.string().max(320).optional(),
});

adminCmsRouter.patch(
  '/settings',
  requireCmsPermission('settings'),
  validateBody(SiteSettingsPatchSchema),
  async (req, res, next) => {
    try {
      await ensureCmsSeedIfEmpty();
      const body = req.body as z.infer<typeof SiteSettingsPatchSchema>;
      const update: Record<string, unknown> = { updatedBy: req.auth!.userId };
      if (body.brandName !== undefined) update.brandName = sanitizePlainText(body.brandName);
      if (body.tagline !== undefined) update.tagline = sanitizePlainText(body.tagline);
      if (body.vision !== undefined) update.vision = sanitizePlainText(body.vision);
      if (body.mission !== undefined) update.mission = sanitizePlainText(body.mission);
      if (body.contactEmail !== undefined) update.contactEmail = sanitizePlainText(body.contactEmail);
      if (body.supportPhone !== undefined) update.supportPhone = sanitizePlainText(body.supportPhone);
      if (body.businessAddress !== undefined) update.businessAddress = sanitizePlainText(body.businessAddress);
      if (body.businessHours !== undefined) update.businessHours = sanitizePlainText(body.businessHours);
      if (body.defaultSeoTitle !== undefined) update.defaultSeoTitle = sanitizePlainText(body.defaultSeoTitle);
      if (body.defaultSeoDescription !== undefined) {
        update.defaultSeoDescription = sanitizePlainText(body.defaultSeoDescription);
      }
      if (body.socialLinks) {
        update.socialLinks = {
          linkedin: sanitizePlainText(body.socialLinks.linkedin || ''),
          twitter: sanitizePlainText(body.socialLinks.twitter || ''),
          youtube: sanitizePlainText(body.socialLinks.youtube || ''),
        };
      }

      const settings = await SiteSettings.findOneAndUpdate(
        { singletonKey: 'tavlori-site' },
        update,
        { new: true, upsert: true }
      );

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.settings_updated',
        resourceType: 'site_settings',
        resourceId: settings._id.toString(),
      });

      res.json({ settings });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- PAGES & SECTIONS ----------------
const PageSectionInputSchema = z.object({
  sectionKey: z.string().min(1).max(60),
  heading: z.string().min(1).max(160),
  subheading: z.string().max(240).optional().default(''),
  body: z.string().max(5000).optional().default(''),
  bullets: z.array(z.string().max(300)).optional().default([]),
  ctaLabel: z.string().max(80).optional().default(''),
  ctaHref: z.string().max(200).optional().default(''),
  mediaUrl: z.string().max(300).optional().default(''),
  order: z.number().int().min(0).default(0),
});

const PageUpsertSchema = z.object({
  slug: z.string().min(2).max(80),
  title: z.string().min(2).max(160),
  seoTitle: z.string().max(160).optional().default(''),
  seoDescription: z.string().max(320).optional().default(''),
  status: z.enum(['draft', 'published']).default('draft'),
  sections: z.array(PageSectionInputSchema).default([]),
});

function sanitizeSections(sections: z.infer<typeof PageSectionInputSchema>[]) {
  return sections.map((s) => ({
    sectionKey: sanitizeSlug(s.sectionKey) || 'section',
    heading: sanitizePlainText(s.heading),
    subheading: sanitizePlainText(s.subheading),
    body: sanitizePlainText(s.body),
    bullets: sanitizeStringArray(s.bullets),
    ctaLabel: sanitizePlainText(s.ctaLabel),
    ctaHref: sanitizePlainText(s.ctaHref),
    mediaUrl: sanitizePlainText(s.mediaUrl),
    order: s.order,
  }));
}

adminCmsRouter.get('/pages', requireCmsPermission('pages'), async (_req, res, next) => {
  try {
    const pages = await CmsPage.find().sort({ slug: 1 }).lean();
    res.json({ pages });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.post(
  '/pages',
  requireCmsPermission('pages'),
  validateBody(PageUpsertSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof PageUpsertSchema>;
      await assertPublishPermissionIfNeeded(req, body.status);
      const slug = sanitizeSlug(body.slug);
      if (!slug) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid page slug.');

      const existing = await CmsPage.findOne({ slug });
      if (existing) {
        throw new AppError(409, 'CONFLICT', `A page with slug "${slug}" already exists.`);
      }

      const page = await CmsPage.create({
        slug,
        title: sanitizePlainText(body.title),
        seoTitle: sanitizePlainText(body.seoTitle),
        seoDescription: sanitizePlainText(body.seoDescription),
        status: body.status,
        sections: sanitizeSections(body.sections),
        publishedAt: body.status === 'published' ? new Date() : null,
        updatedBy: req.auth!.userId,
      });

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: body.status === 'published' ? 'cms.page_published' : 'cms.page_created',
        resourceType: 'cms_page',
        resourceId: page._id.toString(),
        metadata: { slug: page.slug, status: page.status },
      });

      res.status(201).json({ page });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.patch(
  '/pages/:id',
  requireCmsPermission('pages'),
  validateBody(PageUpsertSchema.partial()),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'CMS Page');
      const existing = await CmsPage.findById(req.params.id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'CMS page not found.');

      const body = req.body as Partial<z.infer<typeof PageUpsertSchema>>;
      await assertPublishPermissionIfNeeded(req, body.status, req.params.id, existing.status);

      const update: Record<string, unknown> = { updatedBy: req.auth!.userId };
      if (body.slug) {
        const nextSlug = sanitizeSlug(body.slug);
        if (!nextSlug) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid page slug.');
        if (await CmsPage.findOne({ slug: nextSlug, _id: { $ne: req.params.id } })) {
          throw new AppError(409, 'CONFLICT', `A page with slug "${nextSlug}" already exists.`);
        }
        update.slug = nextSlug;
      }
      if (body.title) update.title = sanitizePlainText(body.title);
      if (body.seoTitle !== undefined) update.seoTitle = sanitizePlainText(body.seoTitle);
      if (body.seoDescription !== undefined) update.seoDescription = sanitizePlainText(body.seoDescription);
      if (body.sections) update.sections = sanitizeSections(body.sections);
      if (body.status) {
        update.status = body.status;
        if (body.status === 'published') update.publishedAt = new Date();
      }

      const page = await CmsPage.findByIdAndUpdate(req.params.id, update, { new: true });
      if (!page) throw new AppError(404, 'NOT_FOUND', 'CMS page not found.');

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: body.status === 'published' ? 'cms.page_published' : 'cms.page_updated',
        resourceType: 'cms_page',
        resourceId: page._id.toString(),
        metadata: { slug: page.slug, status: page.status },
      });

      res.json({ page });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete('/pages/:id', requireCmsPermission('pages'), async (req, res, next) => {
  try {
    assertObjectId(req.params.id, 'CMS Page');
    const existing = await CmsPage.findById(req.params.id);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'CMS page not found.');
    await assertPublishPermissionIfNeeded(req, existing.status, req.params.id, existing.status);
    await CmsPage.findByIdAndDelete(req.params.id);

    await recordAuditEvent({
      actorId: req.auth!.userId,
      action: 'cms.page_deleted',
      resourceType: 'cms_page',
      resourceId: req.params.id,
      metadata: { slug: existing.slug },
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------------- SERVICES / PRODUCTS ----------------
const ServiceSchema = z.object({
  slug: z.string().min(2).max(100),
  title: z.string().min(2).max(160),
  category: z.string().min(2).max(80),
  shortSummary: z.string().min(5).max(400),
  description: z.string().min(5).max(4000),
  features: z.array(z.string().max(240)).default([]),
  pricingLabel: z.string().max(120).default('[Placeholder: Contact for Pricing]'),
  ctaLabel: z.string().max(80).default('Learn More'),
  ctaHref: z.string().max(200).default('/contact'),
  mediaUrl: z.string().max(300).optional().default(''),
  featured: z.boolean().default(false),
  order: z.number().int().min(0).default(0),
  status: z.enum(['draft', 'published']).default('draft'),
});

adminCmsRouter.get('/services', requireCmsPermission('services'), async (_req, res, next) => {
  try {
    const services = await ServiceItem.find().sort({ order: 1, createdAt: -1 }).lean();
    res.json({ services });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.post(
  '/services',
  requireCmsPermission('services'),
  validateBody(ServiceSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof ServiceSchema>;
      await assertPublishPermissionIfNeeded(req, body.status);
      const slug = sanitizeSlug(body.slug);
      if (!slug) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid service slug.');
      if (await ServiceItem.findOne({ slug })) {
        throw new AppError(409, 'CONFLICT', `A service with slug "${slug}" already exists.`);
      }

      const service = await ServiceItem.create({
        slug,
        title: sanitizePlainText(body.title),
        category: sanitizePlainText(body.category),
        shortSummary: sanitizePlainText(body.shortSummary),
        description: sanitizePlainText(body.description),
        features: sanitizeStringArray(body.features),
        pricingLabel: sanitizePlainText(body.pricingLabel),
        ctaLabel: sanitizePlainText(body.ctaLabel),
        ctaHref: sanitizePlainText(body.ctaHref),
        mediaUrl: sanitizePlainText(body.mediaUrl),
        featured: body.featured,
        order: body.order,
        status: body.status,
        updatedBy: req.auth!.userId,
      });

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.service_created',
        resourceType: 'service_item',
        resourceId: service._id.toString(),
        metadata: { slug: service.slug, status: service.status },
      });

      res.status(201).json({ service });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.patch(
  '/services/:id',
  requireCmsPermission('services'),
  validateBody(ServiceSchema.partial()),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Service');
      const existing = await ServiceItem.findById(req.params.id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Service not found.');

      const body = req.body as Partial<z.infer<typeof ServiceSchema>>;
      await assertPublishPermissionIfNeeded(req, body.status, req.params.id, existing.status);

      const update: Record<string, unknown> = { updatedBy: req.auth!.userId };
      if (body.slug) {
        const nextSlug = sanitizeSlug(body.slug);
        if (!nextSlug) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid service slug.');
        if (await ServiceItem.findOne({ slug: nextSlug, _id: { $ne: req.params.id } })) {
          throw new AppError(409, 'CONFLICT', `A service with slug "${nextSlug}" already exists.`);
        }
        update.slug = nextSlug;
      }
      if (body.title) update.title = sanitizePlainText(body.title);
      if (body.category) update.category = sanitizePlainText(body.category);
      if (body.shortSummary) update.shortSummary = sanitizePlainText(body.shortSummary);
      if (body.description) update.description = sanitizePlainText(body.description);
      if (body.features) update.features = sanitizeStringArray(body.features);
      if (body.pricingLabel !== undefined) update.pricingLabel = sanitizePlainText(body.pricingLabel);
      if (body.ctaLabel !== undefined) update.ctaLabel = sanitizePlainText(body.ctaLabel);
      if (body.ctaHref !== undefined) update.ctaHref = sanitizePlainText(body.ctaHref);
      if (body.mediaUrl !== undefined) update.mediaUrl = sanitizePlainText(body.mediaUrl);
      if (body.featured !== undefined) update.featured = body.featured;
      if (body.order !== undefined) update.order = body.order;
      if (body.status) update.status = body.status;

      const service = await ServiceItem.findByIdAndUpdate(req.params.id, update, { new: true });
      if (!service) throw new AppError(404, 'NOT_FOUND', 'Service not found.');

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.service_updated',
        resourceType: 'service_item',
        resourceId: service._id.toString(),
        metadata: { status: service.status },
      });

      res.json({ service });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete('/services/:id', requireCmsPermission('services'), async (req, res, next) => {
  try {
    assertObjectId(req.params.id, 'Service');
    const existing = await ServiceItem.findById(req.params.id);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Service not found.');
    await assertPublishPermissionIfNeeded(req, existing.status, req.params.id, existing.status);
    await ServiceItem.findByIdAndDelete(req.params.id);
    await recordAuditEvent({
      actorId: req.auth!.userId,
      action: 'cms.service_deleted',
      resourceType: 'service_item',
      resourceId: req.params.id,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------------- BLOG / INSIGHTS ----------------
const BlogPostSchema = z.object({
  slug: z.string().min(2).max(120),
  title: z.string().min(3).max(180),
  category: z.string().min(2).max(80),
  tags: z.array(z.string().max(40)).default([]),
  excerpt: z.string().min(10).max(500),
  bodyParagraphs: z.array(z.string().min(1).max(5000)).min(1),
  coverMediaUrl: z.string().max(300).optional().default(''),
  authorName: z.string().min(2).max(100),
  status: z.enum(['draft', 'published']).default('draft'),
});

adminCmsRouter.get('/blog', requireCmsPermission('blog'), async (_req, res, next) => {
  try {
    const posts = await BlogPost.find().sort({ updatedAt: -1 }).lean();
    res.json({ posts });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.post(
  '/blog',
  requireCmsPermission('blog'),
  validateBody(BlogPostSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof BlogPostSchema>;
      await assertPublishPermissionIfNeeded(req, body.status);
      const slug = sanitizeSlug(body.slug);
      if (!slug) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid blog slug.');
      if (await BlogPost.findOne({ slug })) {
        throw new AppError(409, 'CONFLICT', `An article with slug "${slug}" already exists.`);
      }

      const post = await BlogPost.create({
        slug,
        title: sanitizePlainText(body.title),
        category: sanitizePlainText(body.category),
        tags: sanitizeStringArray(body.tags),
        excerpt: sanitizePlainText(body.excerpt),
        bodyParagraphs: sanitizeStringArray(body.bodyParagraphs),
        coverMediaUrl: sanitizePlainText(body.coverMediaUrl),
        authorName: sanitizePlainText(body.authorName),
        status: body.status,
        publishedAt: body.status === 'published' ? new Date() : null,
        updatedBy: req.auth!.userId,
      });

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: body.status === 'published' ? 'cms.blog_published' : 'cms.blog_created',
        resourceType: 'blog_post',
        resourceId: post._id.toString(),
        metadata: { slug: post.slug, status: post.status },
      });

      res.status(201).json({ post });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.patch(
  '/blog/:id',
  requireCmsPermission('blog'),
  validateBody(BlogPostSchema.partial()),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Blog post');
      const existing = await BlogPost.findById(req.params.id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Blog post not found.');

      const body = req.body as Partial<z.infer<typeof BlogPostSchema>>;
      await assertPublishPermissionIfNeeded(req, body.status, req.params.id, existing.status);

      const update: Record<string, unknown> = { updatedBy: req.auth!.userId };
      if (body.slug) {
        const nextSlug = sanitizeSlug(body.slug);
        if (!nextSlug) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid blog slug.');
        if (await BlogPost.findOne({ slug: nextSlug, _id: { $ne: req.params.id } })) {
          throw new AppError(409, 'CONFLICT', `An article with slug "${nextSlug}" already exists.`);
        }
        update.slug = nextSlug;
      }
      if (body.title) update.title = sanitizePlainText(body.title);
      if (body.category) update.category = sanitizePlainText(body.category);
      if (body.tags) update.tags = sanitizeStringArray(body.tags);
      if (body.excerpt) update.excerpt = sanitizePlainText(body.excerpt);
      if (body.bodyParagraphs) update.bodyParagraphs = sanitizeStringArray(body.bodyParagraphs);
      if (body.coverMediaUrl !== undefined) update.coverMediaUrl = sanitizePlainText(body.coverMediaUrl);
      if (body.authorName) update.authorName = sanitizePlainText(body.authorName);
      if (body.status) {
        update.status = body.status;
        if (body.status === 'published') update.publishedAt = new Date();
      }

      const post = await BlogPost.findByIdAndUpdate(req.params.id, update, { new: true });
      if (!post) throw new AppError(404, 'NOT_FOUND', 'Blog post not found.');

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: body.status === 'published' ? 'cms.blog_published' : 'cms.blog_updated',
        resourceType: 'blog_post',
        resourceId: post._id.toString(),
        metadata: { status: post.status },
      });

      res.json({ post });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete('/blog/:id', requireCmsPermission('blog'), async (req, res, next) => {
  try {
    assertObjectId(req.params.id, 'Blog post');
    const existing = await BlogPost.findById(req.params.id);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Blog post not found.');
    await assertPublishPermissionIfNeeded(req, existing.status, req.params.id, existing.status);
    await BlogPost.findByIdAndDelete(req.params.id);
    await recordAuditEvent({
      actorId: req.auth!.userId,
      action: 'cms.blog_deleted',
      resourceType: 'blog_post',
      resourceId: req.params.id,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------------- CAREERS & APPLICATIONS ----------------
const CareerSchema = z.object({
  slug: z.string().min(2).max(120),
  title: z.string().min(2).max(160),
  department: z.string().min(2).max(80),
  location: z.string().min(2).max(120),
  employmentType: z.enum(['full_time', 'part_time', 'internship', 'contract']),
  summary: z.string().min(10).max(2000),
  responsibilities: z.array(z.string().max(400)).default([]),
  requirements: z.array(z.string().max(400)).default([]),
  status: z.enum(['draft', 'open', 'closed']).default('draft'),
});

adminCmsRouter.get('/careers', requireCmsPermission('careers'), async (_req, res, next) => {
  try {
    const openings = await CareerOpening.find().sort({ createdAt: -1 }).lean();
    res.json({ openings });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.post(
  '/careers',
  requireCmsPermission('careers'),
  validateBody(CareerSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof CareerSchema>;
      await assertPublishPermissionIfNeeded(req, body.status);
      const slug = sanitizeSlug(body.slug);
      if (!slug) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid opening slug.');
      if (await CareerOpening.findOne({ slug })) {
        throw new AppError(409, 'CONFLICT', `A career opening with slug "${slug}" already exists.`);
      }

      const opening = await CareerOpening.create({
        slug,
        title: sanitizePlainText(body.title),
        department: sanitizePlainText(body.department),
        location: sanitizePlainText(body.location),
        employmentType: body.employmentType,
        summary: sanitizePlainText(body.summary),
        responsibilities: sanitizeStringArray(body.responsibilities),
        requirements: sanitizeStringArray(body.requirements),
        status: body.status,
        updatedBy: req.auth!.userId,
      });

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.career_created',
        resourceType: 'career_opening',
        resourceId: opening._id.toString(),
        metadata: { status: opening.status },
      });

      res.status(201).json({ opening });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.patch(
  '/careers/:id',
  requireCmsPermission('careers'),
  validateBody(CareerSchema.partial()),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Career opening');
      const existing = await CareerOpening.findById(req.params.id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Career opening not found.');

      const body = req.body as Partial<z.infer<typeof CareerSchema>>;
      await assertPublishPermissionIfNeeded(req, body.status, req.params.id, existing.status);

      const update: Record<string, unknown> = { updatedBy: req.auth!.userId };
      if (body.slug) {
        const nextSlug = sanitizeSlug(body.slug);
        if (!nextSlug) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid opening slug.');
        if (await CareerOpening.findOne({ slug: nextSlug, _id: { $ne: req.params.id } })) {
          throw new AppError(409, 'CONFLICT', `A career opening with slug "${nextSlug}" already exists.`);
        }
        update.slug = nextSlug;
      }
      if (body.title) update.title = sanitizePlainText(body.title);
      if (body.department) update.department = sanitizePlainText(body.department);
      if (body.location) update.location = sanitizePlainText(body.location);
      if (body.employmentType) update.employmentType = body.employmentType;
      if (body.summary) update.summary = sanitizePlainText(body.summary);
      if (body.responsibilities) update.responsibilities = sanitizeStringArray(body.responsibilities);
      if (body.requirements) update.requirements = sanitizeStringArray(body.requirements);
      if (body.status) update.status = body.status;

      const opening = await CareerOpening.findByIdAndUpdate(req.params.id, update, { new: true });
      if (!opening) throw new AppError(404, 'NOT_FOUND', 'Career opening not found.');

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.career_updated',
        resourceType: 'career_opening',
        resourceId: opening._id.toString(),
        metadata: { status: opening.status },
      });

      res.json({ opening });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete('/careers/:id', requireCmsPermission('careers'), async (req, res, next) => {
  try {
    assertObjectId(req.params.id, 'Career opening');
    const existing = await CareerOpening.findById(req.params.id);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Career opening not found.');
    await assertPublishPermissionIfNeeded(req, existing.status, req.params.id, existing.status);
    await CareerOpening.findByIdAndDelete(req.params.id);
    const apps = await JobApplication.find({ openingId: req.params.id }).select('resumeStorageKey');
    for (const app of apps) {
      await deleteResumeFile(app.resumeStorageKey);
    }
    await JobApplication.deleteMany({ openingId: req.params.id });
    await recordAuditEvent({
      actorId: req.auth!.userId,
      action: 'cms.career_deleted',
      resourceType: 'career_opening',
      resourceId: req.params.id,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.get('/applications', requireCmsPermission('careers'), async (_req, res, next) => {
  try {
    const applications = await JobApplication.find()
      .populate('openingId', 'title department')
      .select('-resumeStorageKey')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ applications: applications.map((a) => ({ ...a, hasResume: true })) });
  } catch (err) {
    next(err);
  }
});

const ApplicationUpdateSchema = z.object({
  status: z.enum(['received', 'reviewing', 'shortlisted', 'rejected', 'hired']).optional(),
  adminNotes: z.string().max(1000).optional(),
});

adminCmsRouter.patch(
  '/applications/:id',
  requireCmsPermission('careers'),
  validateBody(ApplicationUpdateSchema),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Job application');
      const body = req.body as z.infer<typeof ApplicationUpdateSchema>;
      const update: Record<string, unknown> = {};
      if (body.status) update.status = body.status;
      if (body.adminNotes !== undefined) update.adminNotes = sanitizePlainText(body.adminNotes);

      const application = await JobApplication.findByIdAndUpdate(req.params.id, update, { new: true }).select(
        '-resumeStorageKey'
      );
      if (!application) throw new AppError(404, 'NOT_FOUND', 'Job application not found.');

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.application_updated',
        resourceType: 'job_application',
        resourceId: application._id.toString(),
        metadata: { status: application.status },
      });

      res.json({ application });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.get(
  '/applications/:id/resume',
  requireCmsPermission('careers'),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Job application');
      const application = await JobApplication.findById(req.params.id).lean();
      if (!application) throw new AppError(404, 'NOT_FOUND', 'Job application not found.');

      const buffer = await readResumeFile(application.resumeStorageKey);
      if (!buffer) throw new AppError(404, 'NOT_FOUND', 'Resume file not found in storage.');

      const safeFilename = (application.resumeOriginalName || 'resume.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
      res.setHeader('Content-Type', application.resumeMimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete(
  '/applications/:id',
  requireCmsPermission('careers'),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Job application');
      const deleted = await JobApplication.findByIdAndDelete(req.params.id);
      if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Job application not found.');
      await deleteResumeFile(deleted.resumeStorageKey);
      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.application_deleted',
        resourceType: 'job_application',
        resourceId: req.params.id,
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- CLIENTS / PARTNERS ----------------
const ClientPartnerSchema = z.object({
  name: z.string().min(2).max(120),
  relationshipType: z.enum(['client', 'partner']),
  logoUrl: z.string().max(300).optional().default(''),
  industry: z.string().max(80).optional().default(''),
  summary: z.string().min(5).max(800),
  websiteUrl: z.string().max(300).optional().default(''),
  order: z.number().int().min(0).default(0),
  status: z.enum(['draft', 'published']).default('draft'),
});

adminCmsRouter.get('/clients', requireCmsPermission('clients'), async (_req, res, next) => {
  try {
    const items = await ClientPartner.find().sort({ order: 1, createdAt: -1 }).lean();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.post(
  '/clients',
  requireCmsPermission('clients'),
  validateBody(ClientPartnerSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof ClientPartnerSchema>;
      await assertPublishPermissionIfNeeded(req, body.status);
      const item = await ClientPartner.create({
        name: sanitizePlainText(body.name),
        relationshipType: body.relationshipType,
        logoUrl: sanitizePlainText(body.logoUrl),
        industry: sanitizePlainText(body.industry),
        summary: sanitizePlainText(body.summary),
        websiteUrl: sanitizePlainText(body.websiteUrl),
        order: body.order,
        status: body.status,
        updatedBy: req.auth!.userId,
      });

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.client_created',
        resourceType: 'client_partner',
        resourceId: item._id.toString(),
        metadata: { status: item.status },
      });

      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.patch(
  '/clients/:id',
  requireCmsPermission('clients'),
  validateBody(ClientPartnerSchema.partial()),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Client/Partner');
      const existing = await ClientPartner.findById(req.params.id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Client or partner not found.');

      const body = req.body as Partial<z.infer<typeof ClientPartnerSchema>>;
      await assertPublishPermissionIfNeeded(req, body.status, req.params.id, existing.status);

      const update: Record<string, unknown> = { updatedBy: req.auth!.userId };
      if (body.name) update.name = sanitizePlainText(body.name);
      if (body.relationshipType) update.relationshipType = body.relationshipType;
      if (body.logoUrl !== undefined) update.logoUrl = sanitizePlainText(body.logoUrl);
      if (body.industry !== undefined) update.industry = sanitizePlainText(body.industry);
      if (body.summary) update.summary = sanitizePlainText(body.summary);
      if (body.websiteUrl !== undefined) update.websiteUrl = sanitizePlainText(body.websiteUrl);
      if (body.order !== undefined) update.order = body.order;
      if (body.status) update.status = body.status;

      const item = await ClientPartner.findByIdAndUpdate(req.params.id, update, { new: true });
      if (!item) throw new AppError(404, 'NOT_FOUND', 'Client or partner not found.');

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.client_updated',
        resourceType: 'client_partner',
        resourceId: item._id.toString(),
        metadata: { status: item.status },
      });

      res.json({ item });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete('/clients/:id', requireCmsPermission('clients'), async (req, res, next) => {
  try {
    assertObjectId(req.params.id, 'Client/Partner');
    const existing = await ClientPartner.findById(req.params.id);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Client or partner not found.');
    await assertPublishPermissionIfNeeded(req, existing.status, req.params.id, existing.status);
    await ClientPartner.findByIdAndDelete(req.params.id);
    await recordAuditEvent({
      actorId: req.auth!.userId,
      action: 'cms.client_deleted',
      resourceType: 'client_partner',
      resourceId: req.params.id,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------------- TESTIMONIALS ----------------
const TestimonialSchema = z.object({
  authorName: z.string().min(2).max(100),
  authorRole: z.string().min(2).max(100),
  organization: z.string().min(2).max(120),
  quote: z.string().min(10).max(1200),
  rating: z.number().int().min(1).max(5).default(5),
  relatedService: z.string().max(120).optional().default(''),
  avatarUrl: z.string().max(300).optional().default(''),
  featured: z.boolean().default(false),
  order: z.number().int().min(0).default(0),
  status: z.enum(['draft', 'published']).default('draft'),
});

adminCmsRouter.get('/testimonials', requireCmsPermission('testimonials'), async (_req, res, next) => {
  try {
    const testimonials = await Testimonial.find().sort({ order: 1, createdAt: -1 }).lean();
    res.json({ testimonials });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.post(
  '/testimonials',
  requireCmsPermission('testimonials'),
  validateBody(TestimonialSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof TestimonialSchema>;
      await assertPublishPermissionIfNeeded(req, body.status);
      const testimonial = await Testimonial.create({
        authorName: sanitizePlainText(body.authorName),
        authorRole: sanitizePlainText(body.authorRole),
        organization: sanitizePlainText(body.organization),
        quote: sanitizePlainText(body.quote),
        rating: body.rating,
        relatedService: sanitizePlainText(body.relatedService),
        avatarUrl: sanitizePlainText(body.avatarUrl),
        featured: body.featured,
        order: body.order,
        status: body.status,
        updatedBy: req.auth!.userId,
      });

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.testimonial_created',
        resourceType: 'testimonial',
        resourceId: testimonial._id.toString(),
        metadata: { status: testimonial.status },
      });

      res.status(201).json({ testimonial });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.patch(
  '/testimonials/:id',
  requireCmsPermission('testimonials'),
  validateBody(TestimonialSchema.partial()),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Testimonial');
      const existing = await Testimonial.findById(req.params.id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Testimonial not found.');

      const body = req.body as Partial<z.infer<typeof TestimonialSchema>>;
      await assertPublishPermissionIfNeeded(req, body.status, req.params.id, existing.status);

      const update: Record<string, unknown> = { updatedBy: req.auth!.userId };
      if (body.authorName) update.authorName = sanitizePlainText(body.authorName);
      if (body.authorRole) update.authorRole = sanitizePlainText(body.authorRole);
      if (body.organization) update.organization = sanitizePlainText(body.organization);
      if (body.quote) update.quote = sanitizePlainText(body.quote);
      if (body.rating !== undefined) update.rating = body.rating;
      if (body.relatedService !== undefined) update.relatedService = sanitizePlainText(body.relatedService);
      if (body.avatarUrl !== undefined) update.avatarUrl = sanitizePlainText(body.avatarUrl);
      if (body.featured !== undefined) update.featured = body.featured;
      if (body.order !== undefined) update.order = body.order;
      if (body.status) update.status = body.status;

      const testimonial = await Testimonial.findByIdAndUpdate(req.params.id, update, { new: true });
      if (!testimonial) throw new AppError(404, 'NOT_FOUND', 'Testimonial not found.');

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.testimonial_updated',
        resourceType: 'testimonial',
        resourceId: testimonial._id.toString(),
        metadata: { status: testimonial.status },
      });

      res.json({ testimonial });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete(
  '/testimonials/:id',
  requireCmsPermission('testimonials'),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Testimonial');
      const existing = await Testimonial.findById(req.params.id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Testimonial not found.');
      await assertPublishPermissionIfNeeded(req, existing.status, req.params.id, existing.status);
      await Testimonial.findByIdAndDelete(req.params.id);
      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.testimonial_deleted',
        resourceType: 'testimonial',
        resourceId: req.params.id,
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- FAQS ----------------
const FaqSchema = z.object({
  category: z.string().min(2).max(80),
  question: z.string().min(5).max(300),
  answer: z.string().min(5).max(2000),
  order: z.number().int().min(0).default(0),
  status: z.enum(['draft', 'published']).default('draft'),
});

adminCmsRouter.get('/faqs', requireCmsPermission('faqs'), async (_req, res, next) => {
  try {
    const faqs = await FaqItem.find().sort({ category: 1, order: 1 }).lean();
    res.json({ faqs });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.post(
  '/faqs',
  requireCmsPermission('faqs'),
  validateBody(FaqSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof FaqSchema>;
      await assertPublishPermissionIfNeeded(req, body.status);
      const faq = await FaqItem.create({
        category: sanitizePlainText(body.category),
        question: sanitizePlainText(body.question),
        answer: sanitizePlainText(body.answer),
        order: body.order,
        status: body.status,
        updatedBy: req.auth!.userId,
      });
      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.faq_created',
        resourceType: 'faq_item',
        resourceId: faq._id.toString(),
        metadata: { category: faq.category, status: faq.status },
      });
      res.status(201).json({ faq });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.patch(
  '/faqs/:id',
  requireCmsPermission('faqs'),
  validateBody(FaqSchema.partial()),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'FAQ');
      const existing = await FaqItem.findById(req.params.id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'FAQ item not found.');

      const body = req.body as Partial<z.infer<typeof FaqSchema>>;
      await assertPublishPermissionIfNeeded(req, body.status, req.params.id, existing.status);

      const update: Record<string, unknown> = { updatedBy: req.auth!.userId };
      if (body.category) update.category = sanitizePlainText(body.category);
      if (body.question) update.question = sanitizePlainText(body.question);
      if (body.answer) update.answer = sanitizePlainText(body.answer);
      if (body.order !== undefined) update.order = body.order;
      if (body.status) update.status = body.status;

      const faq = await FaqItem.findByIdAndUpdate(req.params.id, update, { new: true });
      if (!faq) throw new AppError(404, 'NOT_FOUND', 'FAQ item not found.');
      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.faq_updated',
        resourceType: 'faq_item',
        resourceId: faq._id.toString(),
        metadata: { status: faq.status },
      });
      res.json({ faq });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete('/faqs/:id', requireCmsPermission('faqs'), async (req, res, next) => {
  try {
    assertObjectId(req.params.id, 'FAQ');
    const existing = await FaqItem.findById(req.params.id);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'FAQ item not found.');
    await assertPublishPermissionIfNeeded(req, existing.status, req.params.id, existing.status);
    await FaqItem.findByIdAndDelete(req.params.id);
    await recordAuditEvent({
      actorId: req.auth!.userId,
      action: 'cms.faq_deleted',
      resourceType: 'faq_item',
      resourceId: req.params.id,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------------- LEGAL DOCUMENTS (PRIVACY & TERMS) ----------------
const LegalPatchSchema = z.object({
  title: z.string().min(3).max(160).optional(),
  version: z.string().min(2).max(40).optional(),
  sections: z
    .array(
      z.object({
        heading: z.string().min(2).max(160),
        body: z.string().min(5).max(8000),
      })
    )
    .optional(),
  status: z.enum(['draft', 'published']).optional(),
});

adminCmsRouter.get('/legal', requireCmsPermission('legal'), async (_req, res, next) => {
  try {
    const documents = await LegalDocument.find().sort({ docType: 1 }).lean();
    res.json({ documents });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.patch(
  '/legal/:docType',
  requireCmsPermission('legal'),
  validateBody(LegalPatchSchema),
  async (req, res, next) => {
    try {
      const docType = req.params.docType;
      if (docType !== 'privacy' && docType !== 'terms') {
        throw new AppError(404, 'NOT_FOUND', 'Legal document type not found.');
      }
      const existing = await LegalDocument.findOne({ docType });
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Legal document not found.');

      const body = req.body as z.infer<typeof LegalPatchSchema>;
      await assertPublishPermissionIfNeeded(req, body.status, existing._id.toString(), existing.status);

      const update: Record<string, unknown> = { updatedBy: req.auth!.userId };
      if (body.title) update.title = sanitizePlainText(body.title);
      if (body.version) update.version = sanitizePlainText(body.version);
      if (body.sections) {
        update.sections = body.sections.map((sec) => ({
          heading: sanitizePlainText(sec.heading),
          body: sanitizePlainText(sec.body),
        }));
      }
      if (body.status) {
        update.status = body.status;
        if (body.status === 'published') update.effectiveDate = new Date();
      }

      const document = await LegalDocument.findOneAndUpdate({ docType }, update, { new: true });
      if (!document) throw new AppError(404, 'NOT_FOUND', 'Legal document not found.');

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.legal_updated',
        resourceType: 'legal_document',
        resourceId: document._id.toString(),
        metadata: { docType, status: document.status, version: document.version },
      });

      res.json({ document });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- CONTACT ENQUIRIES ----------------
const EnquiryUpdateSchema = z.object({
  status: z.enum(['new', 'in_review', 'resolved']).optional(),
  adminNote: z.string().max(1000).optional(),
});

adminCmsRouter.get('/enquiries', requireCmsPermission('enquiries'), async (req, res, next) => {
  try {
    const status = req.query.status as string | undefined;
    const filter: Record<string, unknown> = {};
    if (status && ['new', 'in_review', 'resolved'].includes(status)) filter.status = status;
    const enquiries = await ContactEnquiry.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ enquiries });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.patch(
  '/enquiries/:id',
  requireCmsPermission('enquiries'),
  validateBody(EnquiryUpdateSchema),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Contact enquiry');
      const body = req.body as z.infer<typeof EnquiryUpdateSchema>;
      const update: Record<string, unknown> = { resolvedBy: req.auth!.userId };
      if (body.status) update.status = body.status;
      if (body.adminNote !== undefined) update.adminNote = sanitizePlainText(body.adminNote);

      const enquiry = await ContactEnquiry.findByIdAndUpdate(req.params.id, update, { new: true });
      if (!enquiry) throw new AppError(404, 'NOT_FOUND', 'Contact enquiry not found.');

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.enquiry_updated',
        resourceType: 'contact_enquiry',
        resourceId: enquiry._id.toString(),
        metadata: { status: enquiry.status },
      });

      res.json({ enquiry });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete(
  '/enquiries/:id',
  requireCmsPermission('enquiries'),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Contact enquiry');
      const deleted = await ContactEnquiry.findByIdAndDelete(req.params.id);
      if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Contact enquiry not found.');
      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.enquiry_deleted',
        resourceType: 'contact_enquiry',
        resourceId: req.params.id,
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- MEDIA LIBRARY ----------------
adminCmsRouter.get('/media', requireCmsPermission('media'), async (_req, res, next) => {
  try {
    const media = await MediaAsset.find().sort({ createdAt: -1 }).lean();
    res.json({ media });
  } catch (err) {
    next(err);
  }
});

adminCmsRouter.post(
  '/media',
  requireCmsPermission('media'),
  mediaUpload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file?.buffer) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Please attach an image or video file.');
      }
      if (!ALLOWED_PUBLIC_MEDIA_MIMES[req.file.mimetype]) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Unsupported media type. Allowed: JPEG, PNG, WebP, SVG, MP4, WebM.'
        );
      }
      if (!validateUploadedFileSignature(req.file.mimetype, req.file.buffer)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'File content failed signature/safety validation for the declared MIME type.'
        );
      }

      const BodySchema = z.object({
        title: z.string().trim().min(2).max(120).optional(),
        category: z.enum(['image', 'banner', 'video']).default('image'),
        altText: z.string().trim().max(240).optional().default(''),
      });
      const body = BodySchema.parse(req.body);

      const storageKey = buildPublicMediaKey(body.category, req.file.mimetype);
      await savePublicMediaFile(storageKey, req.file.buffer);

      const assetId = new mongoose.Types.ObjectId();
      const asset = await MediaAsset.create({
        _id: assetId,
        title: sanitizePlainText(body.title || req.file.originalname || 'Uploaded Media'),
        category: body.category,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        storageKey,
        publicUrl: `/api/v1/public/media/${assetId.toString()}`,
        altText: sanitizePlainText(body.altText),
        uploadedBy: req.auth!.userId,
      });

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.media_uploaded',
        resourceType: 'media_asset',
        resourceId: asset._id.toString(),
        metadata: { category: asset.category, mimeType: asset.mimeType },
      });

      res.status(201).json({ asset });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.put(
  '/media/:id',
  requireCmsPermission('media'),
  mediaUpload.single('file'),
  async (req, res, next) => {
    try {
      assertObjectId(req.params.id, 'Media asset');
      const existing = await MediaAsset.findById(req.params.id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Media asset not found.');

      const BodySchema = z.object({
        title: z.string().trim().min(2).max(120).optional(),
        altText: z.string().trim().max(240).optional(),
        category: z.enum(['image', 'banner', 'video']).optional(),
      });
      const body = BodySchema.parse(req.body);

      if (body.title) existing.title = sanitizePlainText(body.title);
      if (body.altText !== undefined) existing.altText = sanitizePlainText(body.altText);
      if (body.category) existing.category = body.category;

      if (req.file?.buffer) {
        if (!ALLOWED_PUBLIC_MEDIA_MIMES[req.file.mimetype]) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Unsupported replacement media MIME type.');
        }
        if (!validateUploadedFileSignature(req.file.mimetype, req.file.buffer)) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Replacement file failed signature validation.');
        }
        const cat = (existing.category === 'document' ? 'image' : existing.category) as
          | 'image'
          | 'banner'
          | 'video';
        const nextKey = buildPublicMediaKey(cat, req.file.mimetype);
        await savePublicMediaFile(nextKey, req.file.buffer);
        const oldKey = existing.storageKey;
        existing.storageKey = nextKey;
        existing.mimeType = req.file.mimetype;
        existing.sizeBytes = req.file.size;
        await existing.save();
        await deletePublicMediaFile(oldKey);
      } else {
        await existing.save();
      }

      await recordAuditEvent({
        actorId: req.auth!.userId,
        action: 'cms.media_replaced',
        resourceType: 'media_asset',
        resourceId: existing._id.toString(),
      });

      res.json({ asset: existing });
    } catch (err) {
      next(err);
    }
  }
);

adminCmsRouter.delete('/media/:id', requireCmsPermission('media'), async (req, res, next) => {
  try {
    assertObjectId(req.params.id, 'Media asset');
    const deleted = await MediaAsset.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Media asset not found.');
    await deletePublicMediaFile(deleted.storageKey);

    await recordAuditEvent({
      actorId: req.auth!.userId,
      action: 'cms.media_deleted',
      resourceType: 'media_asset',
      resourceId: req.params.id,
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

import { Router, type Request } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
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
  User,
} from '../../models/index.js';
import { ensureCmsSeedIfEmpty } from '../../seed/cmsSeed.js';
import { recordAuditEvent } from '../../services/auditService.js';
import {
  ALLOWED_RESUME_MIMES,
  buildResumeStorageKey,
  readPublicMediaFile,
  saveResumeFile,
  deleteResumeFile,
} from '../../services/mediaStorageService.js';
import {
  escapeRegex,
  sanitizePlainText,
  validateUploadedFileSignature,
} from '../../utils/cmsValidation.js';

export const publicCmsRouter = Router();

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const leadRateLimiter = createRateLimiter({
  keyPrefix: 'public_cms_lead',
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many submissions. Please wait a few minutes and try again.',
});

async function isVerifiedCmsPreview(req: Request): Promise<boolean> {
  if (req.query.preview !== 'true') return false;
  try {
    const cookieToken = req.cookies?.k12_token as string | undefined;
    const authHeader = req.headers.authorization;
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const token = cookieToken || bearer;
    if (!token) return false;

    const decoded = jwt.verify(token, env.jwtSecret) as { sub?: string; role?: string; tv?: number };
    if (!decoded.sub) return false;

    const user = await User.findById(decoded.sub).select('role status tokenVersion').lean();
    if (!user || user.status === 'suspended') return false;
    if (typeof decoded.tv === 'number' && decoded.tv !== (user.tokenVersion ?? 0)) return false;

    return user.role === 'platform_admin' || user.role === 'content_admin';
  } catch {
    return false;
  }
}

function parsePagination(query: Request['query']) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

publicCmsRouter.get('/site', async (_req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const settings = await SiteSettings.findOne({ singletonKey: 'tavlori-site' }).lean();
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

publicCmsRouter.get('/pages/:slug', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const allowPreview = await isVerifiedCmsPreview(req);
    const slug = sanitizePlainText(req.params.slug).toLowerCase();
    const filter: Record<string, unknown> = { slug };
    if (!allowPreview) {
      filter.status = 'published';
    }

    const page = await CmsPage.findOne(filter).lean();
    if (!page) {
      throw new AppError(404, 'NOT_FOUND', 'Requested page was not found or is not published.');
    }

    const sortedSections = [...(page.sections || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    res.json({ page: { ...page, sections: sortedSections }, previewMode: allowPreview });
  } catch (err) {
    next(err);
  }
});

publicCmsRouter.get('/services', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const { category, q, featured } = req.query as {
      category?: string;
      q?: string;
      featured?: string;
    };
    const filter: Record<string, unknown> = { status: 'published' };
    if (category) filter.category = sanitizePlainText(category);
    if (featured === 'true') filter.featured = true;
    if (q) {
      const safeQ = escapeRegex(sanitizePlainText(q));
      if (safeQ) {
        filter.$or = [
          { title: { $regex: safeQ, $options: 'i' } },
          { shortSummary: { $regex: safeQ, $options: 'i' } },
          { description: { $regex: safeQ, $options: 'i' } },
        ];
      }
    }

    const services = await ServiceItem.find(filter).sort({ order: 1, createdAt: -1 }).lean();
    const categories = await ServiceItem.distinct('category', { status: 'published' });
    res.json({ services, categories });
  } catch (err) {
    next(err);
  }
});

publicCmsRouter.get('/blog', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const { page, limit, skip } = parsePagination(req.query);
    const { category, tag, q } = req.query as { category?: string; tag?: string; q?: string };

    const filter: Record<string, unknown> = { status: 'published' };
    if (category) filter.category = sanitizePlainText(category);
    if (tag) filter.tags = sanitizePlainText(tag);
    if (q) {
      const safeQ = escapeRegex(sanitizePlainText(q));
      if (safeQ) {
        filter.$or = [
          { title: { $regex: safeQ, $options: 'i' } },
          { excerpt: { $regex: safeQ, $options: 'i' } },
        ];
      }
    }

    const [posts, total, categories] = await Promise.all([
      BlogPost.find(filter).sort({ publishedAt: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
      BlogPost.countDocuments(filter),
      BlogPost.distinct('category', { status: 'published' }),
    ]);

    res.json({
      posts,
      categories,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    next(err);
  }
});

publicCmsRouter.get('/blog/:slug', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const allowPreview = await isVerifiedCmsPreview(req);
    const slug = sanitizePlainText(req.params.slug).toLowerCase();
    const filter: Record<string, unknown> = { slug };
    if (!allowPreview) filter.status = 'published';

    const post = await BlogPost.findOne(filter).lean();
    if (!post) {
      throw new AppError(404, 'NOT_FOUND', 'Article not found or not published.');
    }
    res.json({ post, previewMode: allowPreview });
  } catch (err) {
    next(err);
  }
});

publicCmsRouter.get('/careers', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const { department, employmentType, q } = req.query as {
      department?: string;
      employmentType?: string;
      q?: string;
    };
    const filter: Record<string, unknown> = { status: 'open' };
    if (department) filter.department = sanitizePlainText(department);
    if (employmentType) filter.employmentType = employmentType;
    if (q) {
      const safeQ = escapeRegex(sanitizePlainText(q));
      if (safeQ) {
        filter.$or = [
          { title: { $regex: safeQ, $options: 'i' } },
          { summary: { $regex: safeQ, $options: 'i' } },
        ];
      }
    }

    const openings = await CareerOpening.find(filter).sort({ createdAt: -1 }).lean();
    const departments = await CareerOpening.distinct('department', { status: 'open' });
    res.json({ openings, departments });
  } catch (err) {
    next(err);
  }
});

publicCmsRouter.post(
  '/careers/:id/apply',
  leadRateLimiter,
  resumeUpload.single('resume'),
  async (req, res, next) => {
    try {
      await ensureCmsSeedIfEmpty();
      if (!mongoose.isValidObjectId(req.params.id)) {
        throw new AppError(404, 'NOT_FOUND', 'Career opening not found.');
      }

      const opening = await CareerOpening.findById(req.params.id);
      if (!opening || opening.status !== 'open') {
        throw new AppError(404, 'NOT_FOUND', 'This career opening is closed or unavailable.');
      }

      if (!req.file?.buffer) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Please attach your resume (PDF, DOC, or DOCX).');
      }
      if (!ALLOWED_RESUME_MIMES[req.file.mimetype]) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Resume must be a PDF, DOC, or DOCX file.');
      }
      if (!validateUploadedFileSignature(req.file.mimetype, req.file.buffer)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Resume file contents do not match its declared file type.');
      }

      const BodySchema = z.object({
        applicantName: z.string().trim().min(2).max(100),
        email: z.string().trim().email(),
        phone: z.string().trim().max(30).optional().default(''),
        portfolioUrl: z.string().trim().max(300).optional().default(''),
        coverNote: z.string().trim().max(2500).optional().default(''),
      });

      const body = BodySchema.parse(req.body);
      const storageKey = buildResumeStorageKey(opening._id.toString(), req.file.mimetype);
      await saveResumeFile(storageKey, req.file.buffer);

      const application = await JobApplication.create({
        openingId: opening._id,
        applicantName: sanitizePlainText(body.applicantName),
        email: body.email.toLowerCase(),
        phone: sanitizePlainText(body.phone),
        portfolioUrl: sanitizePlainText(body.portfolioUrl),
        coverNote: sanitizePlainText(body.coverNote),
        resumeStorageKey: storageKey,
        resumeOriginalName: sanitizePlainText(req.file.originalname || 'resume'),
        resumeMimeType: req.file.mimetype,
        resumeSizeBytes: req.file.size,
        status: 'received',
      }).catch(async (createErr) => {
        await deleteResumeFile(storageKey);
        throw createErr;
      });

      await recordAuditEvent({
        action: 'cms.job_application_received',
        resourceType: 'job_application',
        resourceId: application._id.toString(),
        metadata: { openingId: opening._id.toString(), mimeType: req.file.mimetype },
      });

      res.status(201).json({
        applicationId: application._id,
        status: application.status,
        message: 'Your application has been submitted successfully.',
      });
    } catch (err) {
      next(err);
    }
  }
);

publicCmsRouter.get('/clients', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const { relationshipType } = req.query as { relationshipType?: string };
    const filter: Record<string, unknown> = { status: 'published' };
    if (relationshipType === 'client' || relationshipType === 'partner') {
      filter.relationshipType = relationshipType;
    }

    const items = await ClientPartner.find(filter).sort({ order: 1, createdAt: -1 }).lean();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

publicCmsRouter.get('/testimonials', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const { featured, relatedService } = req.query as {
      featured?: string;
      relatedService?: string;
    };
    const filter: Record<string, unknown> = { status: 'published' };
    if (featured === 'true') filter.featured = true;
    if (relatedService) filter.relatedService = sanitizePlainText(relatedService);

    const testimonials = await Testimonial.find(filter).sort({ order: 1, createdAt: -1 }).lean();
    res.json({ testimonials });
  } catch (err) {
    next(err);
  }
});

publicCmsRouter.get('/faqs', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const { category, q } = req.query as { category?: string; q?: string };
    const filter: Record<string, unknown> = { status: 'published' };
    if (category) filter.category = sanitizePlainText(category);
    if (q) {
      const safeQ = escapeRegex(sanitizePlainText(q));
      if (safeQ) {
        filter.$or = [
          { question: { $regex: safeQ, $options: 'i' } },
          { answer: { $regex: safeQ, $options: 'i' } },
        ];
      }
    }

    const faqs = await FaqItem.find(filter).sort({ order: 1, createdAt: 1 }).lean();
    const categories = await FaqItem.distinct('category', { status: 'published' });
    res.json({ faqs, categories });
  } catch (err) {
    next(err);
  }
});

publicCmsRouter.get('/legal/:type', async (req, res, next) => {
  try {
    await ensureCmsSeedIfEmpty();
    const docType = req.params.type;
    if (docType !== 'privacy' && docType !== 'terms') {
      throw new AppError(404, 'NOT_FOUND', 'Legal document type not found.');
    }

    const allowPreview = await isVerifiedCmsPreview(req);
    const filter: Record<string, unknown> = { docType };
    if (!allowPreview) {
      filter.status = 'published';
    }

    const document = await LegalDocument.findOne(filter).lean();
    if (!document) {
      throw new AppError(404, 'NOT_FOUND', 'This legal document is not published yet.');
    }

    res.json({ document, previewMode: allowPreview });
  } catch (err) {
    next(err);
  }
});

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  organization: z.string().trim().max(120).optional().default(''),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(3000),
});

publicCmsRouter.post(
  '/contact',
  leadRateLimiter,
  validateBody(ContactSchema),
  async (req, res, next) => {
    try {
      await ensureCmsSeedIfEmpty();
      const body = req.body as z.infer<typeof ContactSchema>;
      const enquiry = await ContactEnquiry.create({
        name: sanitizePlainText(body.name),
        email: body.email.toLowerCase(),
        organization: sanitizePlainText(body.organization),
        subject: sanitizePlainText(body.subject),
        message: sanitizePlainText(body.message),
        status: 'new',
      });

      await recordAuditEvent({
        action: 'cms.contact_enquiry_submitted',
        resourceType: 'contact_enquiry',
        resourceId: enquiry._id.toString(),
        metadata: { subject: enquiry.subject },
      });

      res.status(201).json({
        enquiryId: enquiry._id,
        status: enquiry.status,
        message: 'Thank you for contacting Tavlori. Our team will review your enquiry shortly.',
      });
    } catch (err) {
      next(err);
    }
  }
);

publicCmsRouter.get('/media/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError(404, 'NOT_FOUND', 'Media asset not found.');
    }
    const asset = await MediaAsset.findById(req.params.id).lean();
    if (!asset) {
      throw new AppError(404, 'NOT_FOUND', 'Media asset not found.');
    }

    const fileBuffer = await readPublicMediaFile(asset.storageKey);
    if (!fileBuffer) {
      throw new AppError(404, 'NOT_FOUND', 'Media binary not found.');
    }

    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (asset.mimeType === 'image/svg+xml') {
      res.setHeader('Content-Security-Policy', 'sandbox');
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(fileBuffer);
  } catch (err) {
    next(err);
  }
});

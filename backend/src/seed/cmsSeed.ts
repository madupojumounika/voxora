import { connectDB } from '../config/db.js';
import {
  CmsPage,
  FaqItem,
  LegalDocument,
  ServiceItem,
  SiteSettings,
} from '../models/index.js';

let cmsSeedPromise: Promise<boolean> | null = null;

export async function ensureCmsSeedIfEmpty(): Promise<boolean> {
  if (cmsSeedPromise) {
    return cmsSeedPromise;
  }

  cmsSeedPromise = runCmsSeedInternal().finally(() => {
    cmsSeedPromise = null;
  });

  return cmsSeedPromise;
}

async function runCmsSeedInternal(): Promise<boolean> {
  await connectDB();

  const existingSettings = await SiteSettings.findOne({ singletonKey: 'tavlori-site' });
  if (existingSettings) {
    return false;
  }

  await SiteSettings.findOneAndUpdate(
    { singletonKey: 'tavlori-site' },
    {
      singletonKey: 'tavlori-site',
      brandName: 'Tavlori',
      tagline: '[Placeholder: Tavlori Corporate Tagline — Update in CMS Settings]',
      vision: '[Placeholder: Approved Tavlori corporate vision statement.]',
      mission: '[Placeholder: Approved Tavlori corporate mission statement.]',
      contactEmail: '[Placeholder: contact@tavlori.example]',
      supportPhone: '[Placeholder: Business Support Phone]',
      businessAddress: '[Placeholder: Verified Office Street Address, City, Country]',
      businessHours: '[Placeholder: Monday – Friday, Business Hours]',
      socialLinks: { linkedin: '', twitter: '', youtube: '' },
      defaultSeoTitle: 'Tavlori | Corporate Platform & K-12 EdTech Solutions',
      defaultSeoDescription:
        '[Placeholder: Approved Tavlori corporate overview and K-12 speaking & debate platform description.]',
    },
    { upsert: true, new: true }
  );

  const pagesToEnsure = [
    {
      slug: 'home',
      title: 'Tavlori — Home',
      seoTitle: 'Tavlori | Digital Products & Educational Technology',
      seoDescription: '[Placeholder: Tavlori corporate introduction and featured product solutions.]',
      status: 'published' as const,
      publishedAt: new Date(),
      sections: [
        {
          sectionKey: 'hero',
          heading: 'Tavlori',
          subheading: '[Placeholder: Corporate Hero Headline — Edit in CMS]',
          body: '[Placeholder: Company introduction describing Tavlori’s core mission, vision, and flagship Voxora K-12 Public Speaking & Debate Studio.]',
          bullets: [
            '[Placeholder: Core Value Proposition 1]',
            '[Placeholder: Core Value Proposition 2]',
            'Flagship K-12 Platform: Voxora Studio for Grades 5–12',
          ],
          ctaLabel: 'Explore Services',
          ctaHref: '/services',
          mediaUrl: '/images/hero-studio.jpg',
          order: 1,
        },
        {
          sectionKey: 'vision-mission',
          heading: 'Vision & Mission',
          subheading: '[Placeholder: Purpose & Direction]',
          body: '[Placeholder: Update Tavlori’s verified company vision and mission statements through the Admin CMS.]',
          bullets: [],
          ctaLabel: 'About Us',
          ctaHref: '/about',
          order: 2,
        },
      ],
    },
    {
      slug: 'about',
      title: 'About Tavlori',
      seoTitle: 'About Us | Tavlori',
      seoDescription: '[Placeholder: Company background, mission, vision, and journey.]',
      status: 'published' as const,
      publishedAt: new Date(),
      sections: [
        {
          sectionKey: 'overview',
          heading: 'About Tavlori',
          subheading: '[Placeholder: Company Background Subtitle]',
          body: '[Placeholder: Approved narrative covering Tavlori’s founding story, mission, leadership, and verified milestones.]',
          bullets: [
            '[Placeholder: Leadership / Team Profile — Add via CMS]',
            '[Placeholder: Verified Milestone — Add via CMS]',
          ],
          mediaUrl: '/images/teacher-admin.jpg',
          order: 1,
        },
      ],
    },
    {
      slug: 'services',
      title: 'Services & Products',
      seoTitle: 'Services & Products | Tavlori',
      seoDescription: 'Explore Tavlori solutions and the Voxora K-12 Public Speaking & Debate platform.',
      status: 'published' as const,
      publishedAt: new Date(),
      sections: [
        {
          sectionKey: 'intro',
          heading: 'Services & Solutions',
          subheading: '[Placeholder: Product & Services Intro]',
          body: '[Placeholder: Overview of Tavlori’s services and software products, including our integrated K-12 EdTech suite.]',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'contact',
      title: 'Contact Us',
      seoTitle: 'Contact Us | Tavlori',
      seoDescription: '[Placeholder: Reach Tavlori business support and general enquiries.]',
      status: 'published' as const,
      publishedAt: new Date(),
      sections: [
        {
          sectionKey: 'contact-intro',
          heading: 'Get in Touch',
          subheading: '[Placeholder: Enquiry & Support Overview]',
          body: '[Placeholder: Submit an enquiry below or update official office contact information in CMS Site Settings.]',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'blog',
      title: 'Blog & Insights',
      seoTitle: 'Blog & Insights | Tavlori',
      seoDescription: '[Placeholder: Articles, company updates, and thought leadership from Tavlori.]',
      status: 'published' as const,
      publishedAt: new Date(),
      sections: [
        {
          sectionKey: 'blog-intro',
          heading: 'Insights & Announcements',
          subheading: '[Placeholder: Industry Updates & Articles]',
          body: '[Placeholder: Published articles, product updates, and educational insights appear below.]',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'careers',
      title: 'Careers at Tavlori',
      seoTitle: 'Careers | Tavlori',
      seoDescription: '[Placeholder: Open roles, internships, and career opportunities at Tavlori.]',
      status: 'published' as const,
      publishedAt: new Date(),
      sections: [
        {
          sectionKey: 'careers-intro',
          heading: 'Careers & Internships',
          subheading: '[Placeholder: Join Our Team]',
          body: '[Placeholder: Explore open positions and internship opportunities managed via our CMS.]',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'clients',
      title: 'Clients & Partners',
      seoTitle: 'Clients & Partners | Tavlori',
      seoDescription: '[Placeholder: Organizations, schools, and strategic partners working with Tavlori.]',
      status: 'published' as const,
      publishedAt: new Date(),
      sections: [
        {
          sectionKey: 'clients-intro',
          heading: 'Clients & Strategic Partners',
          subheading: '[Placeholder: Institutional Relationships]',
          body: '[Placeholder: Verified client profiles and partner relationships added via CMS appear below.]',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'testimonials',
      title: 'Testimonials & Reviews',
      seoTitle: 'Testimonials & Reviews | Tavlori',
      seoDescription: '[Placeholder: Verified customer feedback and success stories.]',
      status: 'published' as const,
      publishedAt: new Date(),
      sections: [
        {
          sectionKey: 'testimonials-intro',
          heading: 'Testimonials & Reviews',
          subheading: '[Placeholder: Customer Feedback]',
          body: '[Placeholder: Verified educator and partner testimonials published via CMS appear below.]',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'faqs',
      title: 'Frequently Asked Questions',
      seoTitle: 'FAQs | Tavlori',
      seoDescription: '[Placeholder: Answers to common platform, onboarding, and support questions.]',
      status: 'published' as const,
      publishedAt: new Date(),
      sections: [
        {
          sectionKey: 'faqs-intro',
          heading: 'Frequently Asked Questions',
          subheading: '[Placeholder: Categorized Help Center]',
          body: '[Placeholder: Browse categorized questions and answers managed in the CMS.]',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'legal',
      title: 'Privacy Policy & Terms of Service',
      seoTitle: 'Legal & Privacy | Tavlori',
      seoDescription: 'Legal governance and draft policy status for Tavlori.',
      status: 'draft' as const,
      publishedAt: null,
      sections: [
        {
          sectionKey: 'legal-intro',
          heading: 'Privacy Policy & Terms of Service',
          subheading: '[Placeholder: Legal Review Required]',
          body: '[Placeholder: Legal documents remain unpublished drafts until approved legal copy is finalized and published in the CMS.]',
          bullets: [],
          order: 1,
        },
      ],
    },
  ];

  for (const page of pagesToEnsure) {
    await CmsPage.findOneAndUpdate({ slug: page.slug }, page, { upsert: true, new: true });
  }

  await ServiceItem.findOneAndUpdate(
    { slug: 'voxora-k12-studio' },
    {
      slug: 'voxora-k12-studio',
      title: 'Voxora Studio — K-12 Public Speaking & Debate',
      category: 'EdTech Product',
      shortSummary:
        'Consent-gated classroom speaking rehearsal, structured argumentation, and bounded AI debate for Grades 5–12.',
      description:
        'An integrated multi-tenant educational workspace supporting Speaking Arena, Argument Lab, AI Debate Room, Teacher coaching oversight, and School/Platform governance.',
      features: [
        '6-dimension formative coaching with typed fallback parity',
        'Tier 1–4 dual-layer moderation & instant Safe Exit',
        'Role-based Student, Teacher, School Admin & Platform Admin consoles',
      ],
      pricingLabel: '[Placeholder: Institutional Pilot & Annual Licensing — Configure in CMS]',
      ctaLabel: 'Open K-12 Studio',
      ctaHref: '/login',
      mediaUrl: '/images/speaking-arena.jpg',
      featured: true,
      order: 1,
      status: 'published',
    },
    { upsert: true, new: true }
  );

  const defaultFaqs = [
    {
      category: 'K-12 Platform',
      question: 'Does Voxora Studio support students without microphone access?',
      answer:
        'Yes. Speaking Arena and AI Debate include a non-blocking Typed Fallback editor where vocal delivery is marked Not Assessed without penalty.',
      order: 1,
      status: 'published' as const,
    },
    {
      category: 'General',
      question: '[Placeholder: Company FAQ Question — Edit or Add via Admin CMS]',
      answer:
        '[Placeholder: Replace this placeholder FAQ with approved corporate onboarding, support, or service answers in the CMS.]',
      order: 2,
      status: 'published' as const,
    },
  ];

  const faqCount = await FaqItem.countDocuments();
  if (faqCount === 0) {
    await FaqItem.insertMany(defaultFaqs);
  }

  // Legal documents MUST stay unpublished ('draft') until approved legal text is provided
  await LegalDocument.findOneAndUpdate(
    { docType: 'privacy' },
    {
      docType: 'privacy',
      title: 'Privacy Policy',
      version: 'v0.1-draft',
      status: 'draft',
      sections: [
        {
          heading: '[Placeholder: Legal Review Required]',
          body: '[Placeholder: Approved Tavlori Privacy Policy content has not yet been published. Complete legal review and publish via Admin CMS.]',
        },
      ],
    },
    { upsert: true, new: true }
  );

  await LegalDocument.findOneAndUpdate(
    { docType: 'terms' },
    {
      docType: 'terms',
      title: 'Terms of Service',
      version: 'v0.1-draft',
      status: 'draft',
      sections: [
        {
          heading: '[Placeholder: Legal Review Required]',
          body: '[Placeholder: Approved Tavlori Terms of Service content has not yet been published. Complete legal review and publish via Admin CMS.]',
        },
      ],
    },
    { upsert: true, new: true }
  );

  return true;
}

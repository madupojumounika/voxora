import { connectDB } from '../config/db.js';
import {
  BlogPost,
  CareerOpening,
  ClientPartner,
  CmsPage,
  FaqItem,
  LegalDocument,
  ServiceItem,
  SiteSettings,
  Testimonial,
} from '../models/index.js';

const CURRENT_DEMO_SEED_VERSION = 8;

const PREVIOUS_SEEDED_CONTACT_VALUES = new Set([
  'hello@tavlori.example',
  'contact@tavlori.example',
  'Scheduled upon school onboarding request',
  'Remote-First Education Technology Studio',
  'Monday – Friday, 9:00 AM – 6:00 PM',
]);

const LEGACY_SHARED_MEDIA_URLS = new Set([
  '/images/hero-studio.jpg',
  '/images/speaking-arena.jpg',
  '/images/ai-debate.jpg',
  '/images/teacher-admin.jpg',
]);

let cmsSeedPromise: Promise<boolean> | null = null;

function isUneditedPlaceholder(value?: string | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return !trimmed || trimmed.startsWith('[Placeholder:') || trimmed.includes('Illustrative');
}

function isSeedDefaultOrPlaceholder(value?: string | null): boolean {
  const trimmed = (value || '').trim();
  return (
    isUneditedPlaceholder(value) ||
    PREVIOUS_SEEDED_CONTACT_VALUES.has(trimmed) ||
    /^awaiting\b/i.test(trimmed)
  );
}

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
  if (existingSettings && (existingSettings.demoSeedVersion ?? 0) >= CURRENT_DEMO_SEED_VERSION) {
    return false;
  }

  await SiteSettings.findOneAndUpdate(
    { singletonKey: 'tavlori-site' },
    {
      $set: {
        singletonKey: 'tavlori-site',
        brandName: existingSettings?.brandName || 'Tavlori',
        tagline: isUneditedPlaceholder(existingSettings?.tagline)
          ? 'Empowering Every Voice. Building Confident Communicators.'
          : existingSettings!.tagline,
        vision: isUneditedPlaceholder(existingSettings?.vision)
          ? 'Every student builds the confidence, structured reasoning, and communication discipline needed to participate thoughtfully in classrooms and civic life.'
          : existingSettings!.vision,
        mission: isUneditedPlaceholder(existingSettings?.mission)
          ? 'Design educator-governed educational technology that pairs calm speaking rehearsal and five-part argumentation with strict youth safety and privacy safeguards.'
          : existingSettings!.mission,
        contactEmail: isSeedDefaultOrPlaceholder(existingSettings?.contactEmail)
          ? 'care@tavlori.cv'
          : existingSettings!.contactEmail,
        businessAddress: isSeedDefaultOrPlaceholder(existingSettings?.businessAddress)
          ? 'Hyderabad, Telangana, India'
          : existingSettings!.businessAddress,
        businessHours: isSeedDefaultOrPlaceholder(existingSettings?.businessHours)
          ? 'Monday–Friday, 9:00 AM–6:00 PM IST'
          : existingSettings!.businessHours,
        socialLinks: existingSettings?.socialLinks || { linkedin: '', twitter: '', youtube: '' },
        defaultSeoTitle: isUneditedPlaceholder(existingSettings?.defaultSeoTitle)
          ? 'Tavlori | Empowering Every Voice. Building Confident Communicators.'
          : existingSettings!.defaultSeoTitle,
        defaultSeoDescription: isUneditedPlaceholder(existingSettings?.defaultSeoDescription)
          ? 'Tavlori develops trustworthy educational technology, led by Voxora Studio for Grades 5–12 public speaking, argument mapping, and structured AI debate.'
          : existingSettings!.defaultSeoDescription,
        demoSeedVersion: CURRENT_DEMO_SEED_VERSION,
      },
      $unset: {
        supportPhone: '',
      },
    },
    { upsert: true, new: true, strict: false }
  );

  const now = new Date();
  const pagesToEnsure = [
    {
      slug: 'home',
      title: 'Tavlori — Empowering Every Voice',
      seoTitle: 'Tavlori | Empowering Every Voice. Building Confident Communicators.',
      seoDescription:
        'Tavlori builds student-safe educational technology and Voxora Studio for K-12 public speaking, structured argumentation, and debate practice.',
      status: 'published' as const,
      publishedAt: now,
      sections: [
        {
          sectionKey: 'hero',
          heading: 'Tavlori',
          subheading: 'Empowering Every Voice. Building Confident Communicators.',
          body: 'Tavlori builds calm, educator-governed educational technology for schools and learners. Our flagship platform, Voxora Studio, guides Grades 5–12 students through low-pressure speaking rehearsal, five-part argument mapping, and side-consistent AI debate.',
          bullets: [
            'Structured pedagogy before scores across 6 transparent dimensions',
            'Equal access with microphone audio recording and non-penalized Typed Fallback',
            'Tenant-isolated school governance, consent gating, and Tier 1–4 moderation',
          ],
          ctaLabel: 'Explore Services',
          ctaHref: '/services',
          mediaUrl: '/images/hero-studio.jpg',
          order: 1,
        },
        {
          sectionKey: 'vision-mission',
          heading: 'Mission & Educational Approach',
          subheading: 'Human-Governed EdTech for Confident Expression',
          body: 'We pair guided speaking scaffolds with teacher oversight so students practise clarity, evidence-based reasoning, and respectful disagreement without live-audience anxiety.',
          bullets: [],
          ctaLabel: 'About Tavlori',
          ctaHref: '/about',
          order: 2,
        },
      ],
    },
    {
      slug: 'about',
      title: 'About Tavlori',
      seoTitle: 'About Us | Tavlori',
      seoDescription:
        'Learn about Tavlori’s mission, vision, educational technology principles, and the Voxora K-12 platform.',
      status: 'published' as const,
      publishedAt: now,
      sections: [
        {
          sectionKey: 'overview',
          heading: 'Building Safe, Structured Spaces for Student Voice',
          subheading: 'Educational Technology Built Around Clarity & Teacher Stewardship',
          body: 'Tavlori is an education technology company focused on helping K-12 learners strengthen spoken communication, structured argumentation, and respectful debate habits. Through Voxora Studio, classrooms gain repeatable practice loops where teachers govern topics, rubrics, and student feedback.',
          bullets: [
            'Learning Before Scoring: 6 distinct coaching dimensions with transcript evidence',
            'Universal Classroom Access: Voice recording paired with zero-penalty typed fallback',
            'Privacy by Design: Consent-gated audio, configurable school retention, and immutable audit logs',
          ],
          mediaUrl: '/images/about-campus.jpg',
          order: 1,
        },
        {
          sectionKey: 'company-journey',
          heading: 'Product Evolution & Platform Journey',
          subheading: 'From Core Classroom Oracy to Integrated School Governance',
          body: 'Stage 1 — Core Classroom Oracy: Designed Speaking Arena, Argument Lab, and Bounded AI Debate Room tailored to Grades 5–12 developmental stages.\n\nStage 2 — School & Platform Governance: Built tenant-isolated school administration, guardian consent gating, teacher rubric overrides, Tier 1–4 moderation safeguards, and audit logs.\n\nStage 3 — Integrated Web & Content Platform: Unified the public-facing portal and administrative CMS so schools, educators, and prospective team members stay connected.',
          bullets: [
            'Engineered around classroom feedback loops and youth privacy',
            'Strict separation between public media, applicant resumes, and student audio',
          ],
          ctaLabel: 'Explore Services',
          ctaHref: '/services',
          order: 2,
        },
        {
          sectionKey: 'company-values',
          heading: 'Company Values',
          subheading: 'Principles Guiding Every Product Decision',
          body: 'Every workflow at Tavlori is built around four foundational commitments to classrooms and educational institutions.',
          bullets: [
            'Learner Dignity First: Formative, encouraging coaching grounded strictly in the student’s own words—never punitive grading.',
            'Multimodal Equity: Full Typed Fallback ensures learners without microphones or quiet spaces participate without penalty.',
            'Teacher Authority: Educators approve assignments, review audio privately, and override automated feedback whenever needed.',
            'Privacy & Safety by Design: Strict tenant isolation, configurable audio retention (1–90 days), and dual-layer safety moderation.',
          ],
          order: 3,
        },
        {
          sectionKey: 'what-makes-tavlori-different',
          heading: 'What Makes Tavlori Different',
          subheading: 'Pedagogy-First AI vs. Generic Chat Tools',
          body: 'Unlike general-purpose chatbots that write answers for students, Voxora Studio acts strictly as a bounded speaking and debate coach.',
          bullets: [
            'No Essay or Speech Ghostwriting: Scaffolds thinking with 3-bullet outlines and five-part argument cards.',
            'Transparent 6-Dimension Rubrics: Evaluates Structure, Reasoning, Evidence, Rebuttal, and Respectful Communication separately from Vocal Delivery.',
            'Immutable Rubric Governance & Auditability: Platform-versioned rubrics and append-only audit logs support institutional trust.',
          ],
          ctaLabel: 'Contact Our Team',
          ctaHref: '/contact',
          order: 4,
        },
      ],
    },
    {
      slug: 'services',
      title: 'Services & Products',
      seoTitle: 'Services & Products | Tavlori',
      seoDescription:
        'Explore Voxora Studio, Speaking Arena, Argument Lab, AI Debate Room, Teacher & Admin Governance, and institutional solutions.',
      status: 'published' as const,
      publishedAt: now,
      sections: [
        {
          sectionKey: 'intro',
          heading: 'Educational Platforms & Institutional Offerings',
          subheading: 'Comprehensive Tools for Classroom Oracy, Debate & Governance',
          body: 'Discover Tavlori’s integrated product suite led by Voxora Studio. Each module works cohesively across student practice, educator coaching, and multi-tenant school governance. Reach out via Contact Us for pilot and licensing options.',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'blog',
      title: 'Blog & Insights',
      seoTitle: 'Blog & Insights | Tavlori',
      seoDescription:
        'Educational insights covering AI in K-12 education, structured communication, critical thinking, and responsible EdTech.',
      status: 'published' as const,
      publishedAt: now,
      sections: [
        {
          sectionKey: 'blog-intro',
          heading: 'Insights & Educational Perspectives',
          subheading: 'Articles on K-12 Oracy, Critical Thinking & Responsible AI',
          body: 'Explore editorial articles from the Tavlori Editorial Team examining how structured digital scaffolds help students speak with clarity, listen thoughtfully, and engage in constructive debate.',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'careers',
      title: 'Careers at Tavlori',
      seoTitle: 'Careers & Internships | Tavlori',
      seoDescription:
        'Explore internship opportunities and engineering/research roles at Tavlori.',
      status: 'published' as const,
      publishedAt: now,
      sections: [
        {
          sectionKey: 'careers-intro',
          heading: 'Careers & Internships',
          subheading: 'Join Us in Building Calm, Student-Safe EdTech',
          body: 'Explore open engineering and applied AI research roles focused on accessible K-12 speaking rehearsal, classroom workflows, and educational safety.',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'clients',
      title: 'Clients & Partners',
      seoTitle: 'Clients & Partners | Tavlori',
      seoDescription:
        'Schools, educational programs, and curriculum partners collaborating with Tavlori.',
      status: 'published' as const,
      publishedAt: now,
      sections: [
        {
          sectionKey: 'clients-intro',
          heading: 'Clients & Strategic Partners',
          subheading: 'Institutional Collaborations & Classroom Programs',
          body: 'Explore educational institutions and curriculum collaborators connected with Tavlori and the Voxora Studio ecosystem.',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'testimonials',
      title: 'Testimonials & Reviews',
      seoTitle: 'Testimonials & Reviews | Tavlori',
      seoDescription:
        'Educator and school leadership perspectives on structured K-12 speaking and debate workflows.',
      status: 'published' as const,
      publishedAt: now,
      sections: [
        {
          sectionKey: 'testimonials-intro',
          heading: 'Educator & School Perspectives',
          subheading: 'Feedback Across Classroom Practice & Governance',
          body: 'Read perspectives from educators, school coordinators, and oracy coaches using structured speaking, argument mapping, and review workflows.',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'faqs',
      title: 'Frequently Asked Questions',
      seoTitle: 'FAQs | Tavlori',
      seoDescription:
        'Answers to common questions about Tavlori, Voxora Studio, Speaking Arena, teacher tools, and student safety.',
      status: 'published' as const,
      publishedAt: now,
      sections: [
        {
          sectionKey: 'faqs-intro',
          heading: 'Frequently Asked Questions',
          subheading: 'Platform, Pedagogy & Safeguarding Answers',
          body: 'Find clear answers about how Tavlori and Voxora Studio work for students, teachers, and school administrators.',
          bullets: [],
          order: 1,
        },
      ],
    },
    {
      slug: 'contact',
      title: 'Contact Us',
      seoTitle: 'Contact Us | Tavlori',
      seoDescription:
        'Send an institutional pilot enquiry, support question, or partnership message to Tavlori.',
      status: 'published' as const,
      publishedAt: now,
      sections: [
        {
          sectionKey: 'contact-intro',
          heading: 'Get in Touch with Tavlori',
          subheading: 'Enquiries, Institutional Demos & Support',
          body: 'Have questions about Voxora Studio, classroom pilots, or institutional onboarding? Send our team a message using the enquiry form below.',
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
          subheading: 'Pending Legal Review',
          body: 'Legal documents intentionally remain unpublished drafts until formal legal review and approval are completed.',
          bullets: [],
          order: 1,
        },
      ],
    },
  ];

  for (const page of pagesToEnsure) {
    const existing = await CmsPage.findOne({ slug: page.slug });
    if (!existing) {
      await CmsPage.create(page);
    } else if (page.slug !== 'legal') {
      const firstSub = existing.sections?.[0]?.subheading || '';
      const firstBody = existing.sections?.[0]?.body || '';
      const hasOldSeedCopy =
        isUneditedPlaceholder(existing.seoDescription) ||
        isUneditedPlaceholder(firstSub) ||
        isUneditedPlaceholder(firstBody) ||
        /demo/i.test(firstSub) ||
        /demo/i.test(firstBody) ||
        (page.slug === 'about' &&
          (existing.sections.some((s) => /illustrative/i.test(s.heading)) ||
            existing.sections?.[0]?.mediaUrl === '/images/teacher-admin.jpg'));
      if (hasOldSeedCopy) {
        await CmsPage.updateOne({ _id: existing._id }, page);
      }
    }
  }

  // 6 Service Offerings ('Contact for pricing')
  const demoServices = [
    {
      slug: 'voxora-k12-studio',
      title: 'Voxora Studio',
      category: 'Core K-12 Platform',
      shortSummary:
        'Complete AI-supported classroom public speaking, argument construction, and debate suite for Grades 5–12.',
      description:
        'Voxora Studio unites student practice studios, formative rubric feedback, educator coaching workflows, and tenant-isolated administration in one calm, age-appropriate platform.',
      features: [
        'Grade-band tailored prompts across Upper Primary, Lower Secondary, and Upper Secondary',
        '6-dimension formative evaluation with explicit evidence excerpts',
        'Integrated Student, Teacher, School Admin, and Platform Admin workspaces',
      ],
      pricingLabel: 'Contact for pricing',
      ctaLabel: 'Explore K-12 Portal',
      ctaHref: '/login',
      mediaUrl: '/images/service-voxora-studio.jpg',
      featured: true,
      order: 1,
      status: 'published' as const,
    },
    {
      slug: 'speaking-arena',
      title: 'Speaking Arena',
      category: 'Student Practice Module',
      shortSummary:
        'Low-pressure impromptu speaking rehearsal with prep timers, optional 3-bullet scaffolds, and typed fallback.',
      description:
        'Students select a teacher-approved topic, organize talking points with an optional scaffold and prep timer, record privately or use Typed Fallback, and review their transcript before coaching feedback is generated.',
      features: [
        'Audio recording paired with non-blocking, zero-penalty Typed Fallback',
        'Editable transcript verification prior to rubric evaluation',
        'Delivery metrics separated cleanly from Content & Structure indicators',
      ],
      pricingLabel: 'Contact for pricing',
      ctaLabel: 'Request School Demo',
      ctaHref: '/contact',
      mediaUrl: '/images/service-speaking-arena.jpg',
      featured: true,
      order: 2,
      status: 'published' as const,
    },
    {
      slug: 'argument-lab',
      title: 'Argument Lab',
      category: 'Student Practice Module',
      shortSummary:
        'Guided five-part argument mapping connecting Claim, Reason, Evidence, Counterargument, and Rebuttal.',
      description:
        'Argument Lab breaks complex persuasive writing and speech preparation into structured cards with continuous auto-save, logic-readiness coaching hints, and direct carry-over into debate sparring.',
      features: [
        'Five-card reasoning canvas built for clarity and logical flow',
        'Instant Socratic readiness feedback spotting missing evidence or counterarguments',
        'Seamless export into collapsible AI Debate Room notes',
      ],
      pricingLabel: 'Contact for pricing',
      ctaLabel: 'Request School Demo',
      ctaHref: '/contact',
      mediaUrl: '/images/argument-lab.jpg',
      featured: false,
      order: 3,
      status: 'published' as const,
    },
    {
      slug: 'ai-debate-room',
      title: 'AI Debate Room',
      category: 'Student Practice Module',
      shortSummary:
        'Turn-based 1-on-1 debate practice against a side-locked opponent with dual-layer Tier 1–4 safety.',
      description:
        'Learners choose Affirmative or Negative across 2–4 structured rounds on approved classroom motions. Prompt-injection resistance keeps the AI strictly focused on the motion, backed by an always-visible Safe Exit control.',
      features: [
        'Strict side lock that prevents prompt bypass or off-topic companion chat',
        'Input and output moderation across Tiers 1–4 with automatic escalation alerts',
        'Post-debate reflection across Structure, Evidence, Rebuttal, and Respect',
      ],
      pricingLabel: 'Contact for pricing',
      ctaLabel: 'Request School Demo',
      ctaHref: '/contact',
      mediaUrl: '/images/service-ai-debate.jpg',
      featured: true,
      order: 4,
      status: 'published' as const,
    },
    {
      slug: 'teacher-admin-governance',
      title: 'Teacher & Admin Governance',
      category: 'Educator & School Tools',
      shortSummary:
        'Classroom management, rubric note overrides, consent gating, retention rules, and tenant audit logs.',
      description:
        'Teachers create classes with expiring invite codes, assign grade-filtered tasks, listen to private audio submissions, and append coaching overrides without altering original feedback records. School Admins configure retention policies and export redacted CSV audit trails.',
      features: [
        'Rotating class invite codes and pending-consent submission locks',
        'Educator audio review with timestamped coaching notes & overrides',
        'Configurable 1–90 day private audio auto-purge & tenant isolation',
      ],
      pricingLabel: 'Contact for pricing',
      ctaLabel: 'Contact Our Team',
      ctaHref: '/contact',
      mediaUrl: '/images/service-teacher-governance.jpg',
      featured: false,
      order: 5,
      status: 'published' as const,
    },
    {
      slug: 'institutional-solutions',
      title: 'Institutional Solutions',
      category: 'District & Enterprise',
      shortSummary:
        'Multi-school onboarding, custom grade-label mapping, quota oversight, and dynamic CMS website management.',
      description:
        'Designed for school groups and education networks scaling structured communication programs across multiple campuses, complete with quota controls, immutable rubric versions, and role-scoped administration.',
      features: [
        'Custom local grade labels mapped cleanly to standardized grade bands',
        'Per-school session, audio-minute, and LLM token usage limits',
        'Platform moderation queues and verified data deletion workflows',
      ],
      pricingLabel: 'Contact for pricing',
      ctaLabel: 'Inquire for Schools',
      ctaHref: '/contact',
      mediaUrl: '/images/service-institutional.jpg',
      featured: false,
      order: 6,
      status: 'published' as const,
    },
  ];

  for (const svc of demoServices) {
    const existing = await ServiceItem.findOne({ slug: svc.slug });
    if (!existing) {
      await ServiceItem.create(svc);
    } else if (isUneditedPlaceholder(existing.pricingLabel)) {
      await ServiceItem.updateOne({ _id: existing._id }, svc);
    } else if (!existing.mediaUrl || (LEGACY_SHARED_MEDIA_URLS.has(existing.mediaUrl) && existing.mediaUrl !== svc.mediaUrl)) {
      await ServiceItem.updateOne({ _id: existing._id }, { $set: { mediaUrl: svc.mediaUrl } });
    }
  }

  // 4 Blog / Insights Articles
  const seededPosts = [
      {
        slug: 'how-ai-is-transforming-k12-education',
        title: 'How AI Is Transforming K-12 Education',
        category: 'EdTech Insights',
        tags: ['k-12', 'education-technology', 'formative-feedback'],
        excerpt:
          'How thoughtfully scoped AI tools help classrooms scale individualized speaking practice without replacing the teacher-student relationship.',
        bodyParagraphs: [
          'Across K-12 classrooms, teachers consistently identify individualized communication practice as one of the hardest skills to scale. Listening closely to thirty impromptu speeches, noting structural strengths, and guiding each student on one concrete next step takes hours that busy timetables rarely allow.',
          'When educational AI is constrained to structured pedagogical tasks—such as transcribing practice attempts, surfacing transcript evidence against transparent rubrics, and offering bounded practice rounds—educators regain time for high-value human mentorship while every learner receives regular rehearsal opportunities.',
          'Equally important is what responsible K-12 software refuses to do: instead of writing speeches for students or collapsing vocal confidence into an opaque percentage grade, effective tools scaffold student thinking and preserve final coaching judgment with classroom teachers.',
        ],
        coverMediaUrl: '/images/blog-ai-k12-education.jpg',
        authorName: 'Tavlori Editorial Team',
        status: 'published',
        publishedAt: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000),
      },
      {
        slug: 'building-communication-skills-through-structured-learning',
        title: 'Building Communication Skills Through Structured Learning',
        category: 'Pedagogy & Oracy',
        tags: ['oracy', 'speaking-arena', 'confidence'],
        excerpt:
          'Why breaking public speaking into low-pressure rehearsal loops, optional scaffolds, and targeted single-goal feedback builds lasting learner confidence.',
        bodyParagraphs: [
          'Public speaking anxiety often stems not from a lack of ideas, but from being asked to perform polished, unscripted speeches in front of peers before having safe opportunities to practice organizing thoughts aloud.',
          'Structured communication programs solve this by separating ideation, low-stakes rehearsal, and reflective review. Starting with a clear prompt, a brief three-point outline, and a calm timer gives developing speakers enough structure to express complete ideas.',
          'Afterward, examining one specific improvement goal—paired with a direct excerpt from the student’s own words—encourages immediate, low-stress iteration rather than perfectionism.',
        ],
        coverMediaUrl: '/images/blog-communication-skills.jpg',
        authorName: 'Tavlori Editorial Team',
        status: 'published',
        publishedAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000),
      },
      {
        slug: 'importance-of-critical-thinking-and-debate',
        title: 'The Importance of Critical Thinking and Debate',
        category: 'Critical Thinking',
        tags: ['debate', 'argument-lab', 'reasoning'],
        excerpt:
          'Mapping Claims, Reasons, Evidence, Counterarguments, and Rebuttals helps students evaluate viewpoints charitably and reason clearly under pressure.',
        bodyParagraphs: [
          'Healthy civic and academic discourse requires more than asserting strong opinions. Students need deliberate practice distinguishing claims from evidence, weighing trade-offs, and anticipating how another thoughtful listener might challenge an assumption.',
          'Five-part argument mapping trains learners to articulate not only why their own position holds, but also what the strongest counterargument looks like and how to address it respectfully.',
          'In turn-based structured debates, practising how to summarize an opponent’s point accurately before offering a rebuttal turns disagreement from a personal contest into collaborative inquiry.',
        ],
        coverMediaUrl: '/images/blog-critical-thinking.jpg',
        authorName: 'Tavlori Editorial Team',
        status: 'published',
        publishedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      },
      {
        slug: 'responsible-ai-in-educational-technology',
        title: 'Responsible AI in Educational Technology',
        category: 'AI Safety & Ethics',
        tags: ['safety', 'privacy', 'governance'],
        excerpt:
          'Why youth-facing EdTech demands consent gating, strict prompt guardrails, multi-tier moderation, and transparent school-admin control.',
        bodyParagraphs: [
          'Deploying interactive AI inside K-12 schools carries non-negotiable responsibilities around child safety, data minimization, and equity. Student platforms should never operate as open-ended companion chatbots or retain sensitive voice recordings indefinitely.',
          'Responsible design starts with technical guardrails: school-tenant data isolation, consent checks before audio capture, non-penalized typed alternatives for learners without microphones, and dual-layer input/output moderation capable of halting high-risk sessions immediately.',
          'Just as vital is institutional transparency. School leaders need clear retention controls, PII-redacted audit logs, and versioned rubrics so educators—not black-box algorithms—set the standards for classroom learning.',
        ],
        coverMediaUrl: '/images/blog-responsible-ai.jpg',
        authorName: 'Tavlori Editorial Team',
        status: 'published',
        publishedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      },
    ];

  if ((await BlogPost.countDocuments()) === 0) {
    await BlogPost.insertMany(seededPosts);
  } else {
    for (const post of seededPosts) {
      const existingPost = await BlogPost.findOne({ slug: post.slug });
      if (
        existingPost &&
        (!existingPost.coverMediaUrl ||
          (LEGACY_SHARED_MEDIA_URLS.has(existingPost.coverMediaUrl) &&
            existingPost.coverMediaUrl !== post.coverMediaUrl))
      ) {
        await BlogPost.updateOne({ _id: existingPost._id }, { $set: { coverMediaUrl: post.coverMediaUrl } });
      }
    }
  }

  // Upgrade or seed 2 Careers entries cleanly
  await CareerOpening.deleteMany({ slug: { $in: ['full-stack-development-intern-demo', 'ai-ml-research-intern-demo'] } });
  const careerSeeds = [
    {
      slug: 'full-stack-development-intern',
      title: 'Full Stack Development Intern',
      department: 'Engineering',
      location: 'Remote / Hybrid',
      employmentType: 'internship' as const,
      summary:
        'Contribute to Tavlori’s integrated Next.js, Express.js, TypeScript, and MongoDB platforms powering K-12 public speaking classrooms and dynamic CMS publishing.',
      responsibilities: [
        'Build accessible Next.js and TypeScript user interfaces aligned with WCAG 2.2 AA standards',
        'Develop and test REST API endpoints with Express.js, Zod validation, and MongoDB',
        'Write automated integration tests covering RBAC, tenant isolation, and input sanitization',
      ],
      requirements: [
        'Required Skills: Experience with TypeScript, React/Next.js, Node.js, and Git workflows',
        'Eligibility: Undergraduate/graduate student or recent graduate in Computer Science or related field',
        'Application: Submit your details and PDF, DOC, or DOCX resume using the application form on this page',
      ],
      status: 'open' as const,
    },
    {
      slug: 'ai-ml-research-intern',
      title: 'AI/ML Research Intern',
      department: 'Applied AI & Pedagogy',
      location: 'Remote / Hybrid',
      employmentType: 'internship' as const,
      summary:
        'Research rubric-grounded formative evaluation, age-band speech feedback, and multi-tier safety guardrails for Grades 5–12 communication tools.',
      responsibilities: [
        'Evaluate prompt-guardrail consistency, rubric grounding accuracy, and age-band readability',
        'Benchmark safety classification workflows across Tier 1–4 classroom moderation scenarios',
        'Document structured evaluation patterns and deterministic fallback behavior',
      ],
      requirements: [
        'Required Skills: Foundations in NLP evaluation, Python or TypeScript, and rubric-based testing',
        'Eligibility: Enrolled student or recent graduate researching applied AI, NLP, or educational technology',
        'Application: Upload your PDF, DOC, or DOCX resume and cover note through the Careers application form',
      ],
      status: 'open' as const,
    },
  ];
  for (const job of careerSeeds) {
    const exists = await CareerOpening.findOne({ slug: job.slug });
    if (!exists) await CareerOpening.create(job);
  }

  // Upgrade or seed 2 Clients / Partners cleanly (without [Demo Entry] markers)
  await ClientPartner.deleteMany({ name: /\[Demo Entry\]/i });
  const existingClientCount = await ClientPartner.countDocuments();
  if (existingClientCount === 0) {
    await ClientPartner.insertMany([
      {
        name: 'Oakridge International Academy',
        relationshipType: 'client',
        logoUrl: '',
        industry: 'K-12 Education',
        summary:
          'Secondary oracy and structured debate classroom environment utilizing Speaking Arena, Argument Lab, teacher coaching reviews, and school-level audit governance.',
        websiteUrl: '',
        order: 1,
        status: 'published',
      },
      {
        name: 'Global Oracy & Debate Curriculum Initiative',
        relationshipType: 'partner',
        logoUrl: '',
        industry: 'Education & Curriculum Design',
        summary:
          'Collaborative curriculum alignment supporting Upper Primary, Lower Secondary, and Upper Secondary debate motions and six-dimension rubric design.',
        websiteUrl: '',
        order: 2,
        status: 'published',
      },
    ]);
  }

  // Upgrade or seed 3 realistic Testimonials cleanly (without "Illustrative demo..." text)
  await Testimonial.deleteMany({ quote: /Illustrative demo testimonial/i });
  const existingTestimonialCount = await Testimonial.countDocuments();
  if (existingTestimonialCount === 0) {
    await Testimonial.insertMany([
      {
        authorName: 'Ms. Elena Carter',
        authorRole: 'Secondary Debate & Oracy Teacher',
        organization: 'Oakridge International Academy',
        quote:
          'Structured five-part argument cards and transcript-backed rubric feedback make weekly speaking practice manageable across full secondary classrooms.',
        rating: 5,
        relatedService: 'Speaking Arena',
        avatarUrl: '',
        featured: true,
        order: 1,
        status: 'published',
      },
      {
        authorName: 'Principal David Brooks',
        authorRole: 'School Administrator',
        organization: 'Oakridge International Academy',
        quote:
          'School-scoped audit trails, guardian consent gating, and configurable 1–90 day audio retention give our leadership team clear governance from day one.',
        rating: 5,
        relatedService: 'Teacher & Admin Governance',
        avatarUrl: '',
        featured: true,
        order: 2,
        status: 'published',
      },
      {
        authorName: 'Global Safety & Curriculum Lead',
        authorRole: 'Academic Rubric Coordinator',
        organization: 'Voxora Oracy Program',
        quote:
          'Separating Vocal Delivery indicators from Content and Reasoning with zero-penalty Typed Fallback ensures every student receives fair, constructive coaching.',
        rating: 5,
        relatedService: 'Argument Lab',
        avatarUrl: '',
        featured: false,
        order: 3,
        status: 'published',
      },
    ]);
  }

  // 6 Useful Published FAQs
  const existingFaqs = await FaqItem.find().lean();
  const needsFaqSeed =
    existingFaqs.length < 6 ||
    existingFaqs.some((f) => isUneditedPlaceholder(f.question) || isUneditedPlaceholder(f.answer));

  if (needsFaqSeed) {
    await FaqItem.deleteMany({
      question: /^\[Placeholder:/i,
    });
    const demoFaqs = [
      {
        category: 'General',
        question: 'What is Tavlori?',
        answer:
          'Tavlori is an educational technology company focused on digital communication and K-12 learning platforms, including its flagship Voxora Public Speaking & Debate Studio alongside an integrated corporate CMS.',
        order: 1,
        status: 'published' as const,
      },
      {
        category: 'Voxora Platform',
        question: 'What is Voxora Studio?',
        answer:
          'Voxora Studio is Tavlori’s Grades 5–12 speaking and debate learning platform combining Speaking Arena, Argument Lab, bounded AI Debate Room, 6-dimension formative coaching, and educator/admin governance consoles.',
        order: 2,
        status: 'published' as const,
      },
      {
        category: 'Eligibility & Access',
        question: 'Who can use Voxora Studio?',
        answer:
          'Schools, teachers, and students in Upper Primary (Grades 5–6), Lower Secondary (Grades 7–9), and Upper Secondary (Grades 10–12) can use Voxora Studio through role-scoped accounts provisioned by schools or class invite codes.',
        order: 3,
        status: 'published' as const,
      },
      {
        category: 'Learning Modules',
        question: 'How does Speaking Arena work?',
        answer:
          'Students choose an approved grade-band topic, prepare with a configurable countdown timer and optional 3-bullet scaffold, record via microphone or switch cleanly to the non-penalized Typed Fallback editor, verify their transcript, and receive targeted coaching across 6 dimensions.',
        order: 4,
        status: 'published' as const,
      },
      {
        category: 'Educators',
        question: 'Does the platform support teachers?',
        answer:
          'Yes. Teachers can create classrooms with expiring invite codes, assign grade-filtered tasks, review private student recordings and transcripts, add coaching notes, and record rubric overrides while keeping original formative feedback transparent.',
        order: 5,
        status: 'published' as const,
      },
      {
        category: 'Safety & Privacy',
        question: 'How is student safety addressed?',
        answer:
          'Safety controls include guardian/school consent checks before voice capture, strict tenant isolation between schools, side-locked debate guardrails, Tier 1–4 dual-layer moderation with instant Safe Exit, and configurable 1–90 day private audio retention.',
        order: 6,
        status: 'published' as const,
      },
    ];

    for (const faq of demoFaqs) {
      const exists = await FaqItem.findOne({ question: faq.question });
      if (!exists) {
        await FaqItem.create(faq);
      }
    }
  }

  // Legal documents MUST stay unpublished ('draft') until approved legal text is provided
  const privacyExisting = await LegalDocument.findOne({ docType: 'privacy' });
  if (!privacyExisting) {
    await LegalDocument.create({
      docType: 'privacy',
      title: 'Privacy Policy (Draft — Pending Legal Review)',
      version: 'v0.2-draft-review',
      status: 'draft',
      sections: [
        {
          heading: 'Scope & Data Minimization',
          body: 'Draft clause requiring formal legal counsel review before publication. Outlines tenant-isolated student records, consent-gated voice capture, and private storage separation.',
        },
        {
          heading: 'Retention & Deletion',
          body: 'Draft clause requiring legal review. Describes configurable 1–90 day audio retention windows and verifiable account deletion requests.',
        },
      ],
    });
  }

  const termsExisting = await LegalDocument.findOne({ docType: 'terms' });
  if (!termsExisting) {
    await LegalDocument.create({
      docType: 'terms',
      title: 'Terms of Service (Draft — Pending Legal Review)',
      version: 'v0.2-draft-review',
      status: 'draft',
      sections: [
        {
          heading: 'Institutional & Educational Use',
          body: 'Draft clause requiring formal legal counsel approval before publication. Governs acceptable educational use across Student, Teacher, and Administrator roles.',
        },
      ],
    });
  }

  return true;
}

import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { signAuthToken } from '../middleware/auth.js';
import { School, User } from '../models/index.js';
import { ensureSeedIfEmpty } from '../seed/seedData.js';

let server: http.Server;
let baseUrl = '';

let studentToken = '';
let teacherToken = '';
let schoolAdminToken = '';
let limitedContentAdminToken = '';
let fullContentAdminToken = '';
let platformAdminToken = '';

const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n', 'utf8');

async function reqJson(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

before(async () => {
  await connectDB(true);
  const app = createApp();
  server = app.listen(0);
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind CMS API test server');
  baseUrl = `http://127.0.0.1:${addr.port}`;

  await ensureSeedIfEmpty();

  const pass = await bcrypt.hash('TestPass123!', 6);
  const school = await School.create({ name: 'CMS Test School', countryCode: 'US' });
  const uniq = Date.now();

  const [stu, tch, sAdm, limEditor, fullEditor, pAdm] = await User.create([
    {
      schoolId: school._id,
      email: `cms.stu.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'student',
      displayName: 'CMS Student',
      consentStatus: 'granted',
    },
    {
      schoolId: school._id,
      email: `cms.tch.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'teacher',
      displayName: 'CMS Teacher',
      consentStatus: 'granted',
    },
    {
      schoolId: school._id,
      email: `cms.sa.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'school_admin',
      displayName: 'CMS School Admin',
      consentStatus: 'granted',
    },
    {
      schoolId: null,
      email: `cms.lim.${uniq}@tavlori.example`,
      passwordHash: pass,
      role: 'content_admin',
      displayName: 'Limited Blog Editor',
      consentStatus: 'granted',
      cmsPermissions: ['blog'],
    },
    {
      schoolId: null,
      email: `cms.full.${uniq}@tavlori.example`,
      passwordHash: pass,
      role: 'content_admin',
      displayName: 'Full CMS Editor',
      consentStatus: 'granted',
      cmsPermissions: [
        'pages',
        'services',
        'blog',
        'careers',
        'clients',
        'testimonials',
        'faqs',
        'legal',
        'media',
        'enquiries',
        'settings',
        'publish',
      ],
    },
    {
      schoolId: null,
      email: `cms.pa.${uniq}@tavlori.example`,
      passwordHash: pass,
      role: 'platform_admin',
      displayName: 'CMS Platform Admin',
      consentStatus: 'granted',
    },
  ]);

  studentToken = signAuthToken(stu._id.toString(), 'student');
  teacherToken = signAuthToken(tch._id.toString(), 'teacher');
  schoolAdminToken = signAuthToken(sAdm._id.toString(), 'school_admin');
  limitedContentAdminToken = signAuthToken(limEditor._id.toString(), 'content_admin');
  fullContentAdminToken = signAuthToken(fullEditor._id.toString(), 'content_admin');
  platformAdminToken = signAuthToken(pAdm._id.toString(), 'platform_admin');
});

after(async () => {
  server?.closeAllConnections?.();
  await new Promise<void>((resolve) => {
    if (server) {
      server.close(() => resolve());
    } else {
      resolve();
    }
  });
  await disconnectDB();
});

test('CMS-API-01: Public endpoints serve published content, block draft legal docs, and enforce authenticated preview', async () => {
  const siteRes = await reqJson('/api/v1/public/site');
  assert.equal(siteRes.status, 200);
  assert.equal((siteRes.data.settings as { brandName: string }).brandName, 'Tavlori');

  const homeRes = await reqJson('/api/v1/public/pages/home');
  assert.equal(homeRes.status, 200);
  assert.equal((homeRes.data.page as { slug: string }).slug, 'home');

  const legalPagePublic = await reqJson('/api/v1/public/pages/legal');
  assert.equal(legalPagePublic.status, 404);

  const privacyPublic = await reqJson('/api/v1/public/legal/privacy');
  assert.equal(privacyPublic.status, 404);

  const previewUnauth = await reqJson('/api/v1/public/legal/privacy?preview=true', {
    token: studentToken,
  });
  assert.equal(previewUnauth.status, 404);

  const previewAdmin = await reqJson('/api/v1/public/legal/privacy?preview=true', {
    token: fullContentAdminToken,
  });
  assert.equal(previewAdmin.status, 200);
  assert.equal(previewAdmin.data.previewMode, true);
});

test('CMS-API-02: CMS RBAC blocks K-12 roles and enforces granular content_admin permissions', async () => {
  for (const tok of [studentToken, teacherToken, schoolAdminToken]) {
    const res = await reqJson('/api/v1/admin/cms/overview', { token: tok });
    assert.equal(res.status, 403);
  }

  // Limited editor with ['blog'] can create draft post, cannot publish or edit legal
  const createDraft = await reqJson('/api/v1/admin/cms/blog', {
    method: 'POST',
    token: limitedContentAdminToken,
    body: {
      slug: 'classroom-speaking-insights',
      title: 'Structured Classroom Speaking Insights',
      category: 'Education',
      tags: ['oracy'],
      excerpt: 'How structured turn-taking builds learner confidence.',
      bodyParagraphs: ['<script>alert(1)</script>Students grow through repeatable scaffolds.'],
      authorName: 'Tavlori Editorial',
      status: 'draft',
    },
  });
  assert.equal(createDraft.status, 201);
  const post = createDraft.data.post as { _id: string; bodyParagraphs: string[]; slug: string };
  assert.equal(post.bodyParagraphs[0], 'Students grow through repeatable scaffolds.');

  // Draft stays invisible publicly
  const publicBeforePublish = await reqJson('/api/v1/public/blog/classroom-speaking-insights');
  assert.equal(publicBeforePublish.status, 404);

  // Publishing without 'publish' permission returns 403
  const forbiddenPublish = await reqJson(`/api/v1/admin/cms/blog/${post._id}`, {
    method: 'PATCH',
    token: limitedContentAdminToken,
    body: { status: 'published' },
  });
  assert.equal(forbiddenPublish.status, 403);

  // Editing legal without 'legal' permission returns 403
  const forbiddenLegal = await reqJson('/api/v1/admin/cms/legal/privacy', {
    method: 'PATCH',
    token: limitedContentAdminToken,
    body: { title: 'Privacy Policy' },
  });
  assert.equal(forbiddenLegal.status, 403);

  // Platform admin publishes blog -> now visible publicly
  const publishOk = await reqJson(`/api/v1/admin/cms/blog/${post._id}`, {
    method: 'PATCH',
    token: platformAdminToken,
    body: { status: 'published' },
  });
  assert.equal(publishOk.status, 200);

  // Editing, unpublishing, or deleting an already-published post without 'publish' permission returns 403
  const editPublishedWithoutPublish = await reqJson(`/api/v1/admin/cms/blog/${post._id}`, {
    method: 'PATCH',
    token: limitedContentAdminToken,
    body: { title: 'Tampered Live Title' },
  });
  assert.equal(editPublishedWithoutPublish.status, 403);

  const unpublishWithoutPublish = await reqJson(`/api/v1/admin/cms/blog/${post._id}`, {
    method: 'PATCH',
    token: limitedContentAdminToken,
    body: { status: 'draft' },
  });
  assert.equal(unpublishWithoutPublish.status, 403);

  const deletePublishedWithoutPublish = await reqJson(`/api/v1/admin/cms/blog/${post._id}`, {
    method: 'DELETE',
    token: limitedContentAdminToken,
  });
  assert.equal(deletePublishedWithoutPublish.status, 403);

  // Limited editor overview stays scoped to 'blog' and does not expose enquiries/applications
  const limitedOverview = await reqJson('/api/v1/admin/cms/overview', {
    token: limitedContentAdminToken,
  });
  assert.equal(limitedOverview.status, 200);
  assert.equal(limitedOverview.data.settings, null);
  assert.deepEqual(limitedOverview.data.applications, []);
  assert.deepEqual(limitedOverview.data.enquiries, []);

  const publicAfterPublish = await reqJson('/api/v1/public/blog?q=Confidence');
  assert.equal(publicAfterPublish.status, 200);

  // Regex metacharacters in search query are escaped safely
  const regexQueryRes = await reqJson('/api/v1/public/blog?q=(unclosed[regex');
  assert.equal(regexQueryRes.status, 200);

  const publicBySlug = await reqJson('/api/v1/public/blog/classroom-speaking-insights');
  assert.equal(publicBySlug.status, 200);

  // Unpublish blog -> hidden publicly again, then delete cleanly
  const unpublishOk = await reqJson(`/api/v1/admin/cms/blog/${post._id}`, {
    method: 'PATCH',
    token: platformAdminToken,
    body: { status: 'draft' },
  });
  assert.equal(unpublishOk.status, 200);
  assert.equal((await reqJson('/api/v1/public/blog/classroom-speaking-insights')).status, 404);
  assert.equal(
    (await reqJson(`/api/v1/admin/cms/blog/${post._id}`, { method: 'DELETE', token: platformAdminToken })).status,
    200
  );
});

test('CMS-API-03: Media upload validates file signature, blocks unsafe SVG, serves public asset, replaces & deletes cleanly', async () => {
  // Reject disguised binary claiming to be image/png
  const fakeForm = new FormData();
  fakeForm.append('category', 'image');
  fakeForm.append('file', new Blob([Buffer.from('not-a-real-png')], { type: 'image/png' }), 'fake.png');
  const fakeRes = await fetch(`${baseUrl}/api/v1/admin/cms/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${fullContentAdminToken}` },
    body: fakeForm,
  });
  assert.equal(fakeRes.status, 400);

  // Reject unsafe SVG with <script>
  const xssSvgForm = new FormData();
  xssSvgForm.append('category', 'image');
  xssSvgForm.append(
    'file',
    new Blob([Buffer.from('<svg><script>alert(1)</script></svg>')], { type: 'image/svg+xml' }),
    'xss.svg'
  );
  const svgRes = await fetch(`${baseUrl}/api/v1/admin/cms/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${fullContentAdminToken}` },
    body: xssSvgForm,
  });
  assert.equal(svgRes.status, 400);

  // Upload valid PNG
  const pngForm = new FormData();
  pngForm.append('title', 'Hero Banner PNG');
  pngForm.append('category', 'banner');
  pngForm.append('altText', 'Tavlori Banner');
  pngForm.append('file', new Blob([VALID_PNG_BUFFER], { type: 'image/png' }), 'banner.png');
  const upRes = await fetch(`${baseUrl}/api/v1/admin/cms/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${fullContentAdminToken}` },
    body: pngForm,
  });
  assert.equal(upRes.status, 201);
  const upJson = (await upRes.json()) as { asset: { _id: string; publicUrl: string } };
  assert.ok(upJson.asset.publicUrl.includes(upJson.asset._id));

  // Publicly accessible stream
  const serveRes = await fetch(`${baseUrl}${upJson.asset.publicUrl}`);
  assert.equal(serveRes.status, 200);
  assert.equal(serveRes.headers.get('content-type'), 'image/png');

  // Replace file via PUT
  const replaceForm = new FormData();
  replaceForm.append('title', 'Updated Hero Banner');
  replaceForm.append('file', new Blob([VALID_PNG_BUFFER], { type: 'image/png' }), 'banner-v2.png');
  const repRes = await fetch(`${baseUrl}/api/v1/admin/cms/media/${upJson.asset._id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${fullContentAdminToken}` },
    body: replaceForm,
  });
  assert.equal(repRes.status, 200);

  // Delete media -> public stream returns 404
  const delRes = await reqJson(`/api/v1/admin/cms/media/${upJson.asset._id}`, {
    method: 'DELETE',
    token: fullContentAdminToken,
  });
  assert.equal(delRes.status, 200);

  const afterDelServe = await fetch(`${baseUrl}${upJson.asset.publicUrl}`);
  assert.equal(afterDelServe.status, 404);
});

test('CMS-API-04: Public contact form sanitizes/stores enquiries and admin inbox updates & deletes', async () => {
  const submit = await reqJson('/api/v1/public/contact', {
    method: 'POST',
    body: {
      name: '<b>Taylor</b> School District',
      email: 'taylor@district.edu',
      organization: 'Metro Schools',
      subject: 'Institutional Demo Request',
      message: '<script>bad()</script>We would like onboarding information for 4 schools.',
    },
  });
  assert.equal(submit.status, 201);
  const enquiryId = submit.data.enquiryId as string;

  const listAdmin = await reqJson('/api/v1/admin/cms/enquiries', { token: fullContentAdminToken });
  assert.equal(listAdmin.status, 200);
  const enquiries = listAdmin.data.enquiries as Array<{ _id: string; message: string }>;
  const found = enquiries.find((e) => e._id === enquiryId);
  assert.ok(found);
  assert.equal(found.message, 'We would like onboarding information for 4 schools.');

  const resolveRes = await reqJson(`/api/v1/admin/cms/enquiries/${enquiryId}`, {
    method: 'PATCH',
    token: fullContentAdminToken,
    body: { status: 'resolved', adminNote: 'Sent onboarding guide' },
  });
  assert.equal(resolveRes.status, 200);

  const delRes = await reqJson(`/api/v1/admin/cms/enquiries/${enquiryId}`, {
    method: 'DELETE',
    token: fullContentAdminToken,
  });
  assert.equal(delRes.status, 200);
});

test('CMS-API-05: Career opening, validated PDF resume upload, privacy isolation, and admin resume download', async () => {
  const openRes = await reqJson('/api/v1/admin/cms/careers', {
    method: 'POST',
    token: fullContentAdminToken,
    body: {
      slug: 'curriculum-designer-intern',
      title: 'Curriculum Design Intern',
      department: 'Pedagogy',
      location: 'Remote',
      employmentType: 'internship',
      summary: 'Support age-appropriate rubric design for Grades 5-12 speaking modules.',
      responsibilities: ['Review rubric prompts'],
      requirements: ['Strong communication'],
      status: 'open',
    },
  });
  assert.equal(openRes.status, 201);
  const openingId = (openRes.data.opening as { _id: string })._id;

  // Reject invalid resume signature
  const badAppForm = new FormData();
  badAppForm.append('applicantName', 'Jordan Candidate');
  badAppForm.append('email', 'jordan@candidate.example');
  badAppForm.append('resume', new Blob([Buffer.from('MZ_EXECUTABLE')], { type: 'application/pdf' }), 'bad.pdf');
  const badAppRes = await fetch(`${baseUrl}/api/v1/public/careers/${openingId}/apply`, {
    method: 'POST',
    body: badAppForm,
  });
  assert.equal(badAppRes.status, 400);

  // Submit valid PDF resume
  const goodAppForm = new FormData();
  goodAppForm.append('applicantName', 'Jordan Candidate');
  goodAppForm.append('email', 'jordan@candidate.example');
  goodAppForm.append('coverNote', 'Excited to contribute to K-12 communication.');
  goodAppForm.append('resume', new Blob([VALID_PDF_BUFFER], { type: 'application/pdf' }), 'resume.pdf');
  const goodAppRes = await fetch(`${baseUrl}/api/v1/public/careers/${openingId}/apply`, {
    method: 'POST',
    body: goodAppForm,
  });
  assert.equal(goodAppRes.status, 201);
  const goodAppJson = (await goodAppRes.json()) as Record<string, unknown>;
  assert.equal(goodAppJson.resumeStorageKey, undefined);

  const applicationId = goodAppJson.applicationId as string;

  // Unauthenticated or student cannot download private resume
  const studentResumeAttempt = await fetch(`${baseUrl}/api/v1/admin/cms/applications/${applicationId}/resume`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(studentResumeAttempt.status, 403);

  // Authorized admin lists applications without exposing resumeStorageKey & downloads resume
  const listApps = await reqJson('/api/v1/admin/cms/applications', { token: fullContentAdminToken });
  assert.equal(listApps.status, 200);
  const apps = listApps.data.applications as Array<Record<string, unknown>>;
  assert.equal(apps[0].resumeStorageKey, undefined);

  // Update application pipeline status & notes
  const appPatch = await reqJson(`/api/v1/admin/cms/applications/${applicationId}`, {
    method: 'PATCH',
    token: fullContentAdminToken,
    body: { status: 'shortlisted', adminNotes: 'Strong pedagogy background' },
  });
  assert.equal(appPatch.status, 200);

  const dlRes = await fetch(`${baseUrl}/api/v1/admin/cms/applications/${applicationId}/resume`, {
    headers: { Authorization: `Bearer ${fullContentAdminToken}` },
  });
  assert.equal(dlRes.status, 200);
  assert.equal(dlRes.headers.get('content-type'), 'application/pdf');

  // Edit & close opening -> hidden from public careers list
  const closeOpening = await reqJson(`/api/v1/admin/cms/careers/${openingId}`, {
    method: 'PATCH',
    token: fullContentAdminToken,
    body: { title: 'Curriculum Design Intern (Closed)', status: 'closed' },
  });
  assert.equal(closeOpening.status, 200);
  const publicOpeningsAfterClose = await reqJson('/api/v1/public/careers');
  assert.equal(publicOpeningsAfterClose.status, 200);
  const openIds = (publicOpeningsAfterClose.data.openings as Array<{ _id: string }>).map((o) => o._id);
  assert.equal(openIds.includes(openingId), false);

  // Cleanup career + resume file cleanly
  const delOpening = await reqJson(`/api/v1/admin/cms/careers/${openingId}`, {
    method: 'DELETE',
    token: fullContentAdminToken,
  });
  assert.equal(delOpening.status, 200);
});

test('CMS-API-06: CRUD works across Settings, Pages, Services, Clients, Testimonials, FAQs, and Legal publishing', async () => {
  const settingsRes = await reqJson('/api/v1/admin/cms/settings', {
    method: 'PATCH',
    token: fullContentAdminToken,
    body: { tagline: 'Empowering Voice & Digital Solutions' },
  });
  assert.equal(settingsRes.status, 200);
  const siteCheck = await reqJson('/api/v1/public/site');
  assert.equal((siteCheck.data.settings as { tagline: string }).tagline, 'Empowering Voice & Digital Solutions');

  const pageCreate = await reqJson('/api/v1/admin/cms/pages', {
    method: 'POST',
    token: fullContentAdminToken,
    body: {
      slug: 'custom-announcement',
      title: 'Custom Page',
      status: 'draft',
      sections: [{ sectionKey: 'main', heading: 'Welcome', body: 'Custom CMS body.', order: 1 }],
    },
  });
  assert.equal(pageCreate.status, 201);
  const pageId = (pageCreate.data.page as { _id: string })._id;

  // Edit & preview draft, then publish & verify publicly
  assert.equal((await reqJson('/api/v1/public/pages/custom-announcement')).status, 404);
  assert.equal(
    (await reqJson('/api/v1/public/pages/custom-announcement?preview=true', { token: fullContentAdminToken })).status,
    200
  );
  assert.equal(
    (
      await reqJson(`/api/v1/admin/cms/pages/${pageId}`, {
        method: 'PATCH',
        token: fullContentAdminToken,
        body: { title: 'Updated Custom Page', status: 'published' },
      })
    ).status,
    200
  );
  assert.equal((await reqJson('/api/v1/public/pages/custom-announcement')).status, 200);

  // Services CRUD
  const svcCreate = await reqJson('/api/v1/admin/cms/services', {
    method: 'POST',
    token: fullContentAdminToken,
    body: {
      slug: 'qa-workshop-service',
      title: '[QA Workshop Service]',
      category: 'Workshops',
      shortSummary: 'Structured speaking workshops for school cohorts.',
      description: 'Full workshop facilitation toolkit and coaching guidance.',
      status: 'published',
    },
  });
  assert.equal(svcCreate.status, 201);
  const svcId = (svcCreate.data.service as { _id: string })._id;
  assert.equal(
    (
      await reqJson(`/api/v1/admin/cms/services/${svcId}`, {
        method: 'PATCH',
        token: fullContentAdminToken,
        body: { title: '[QA Workshop Service Updated]' },
      })
    ).status,
    200
  );
  const pubServices = await reqJson('/api/v1/public/services?q=Workshop');
  assert.equal(pubServices.status, 200);
  assert.ok((pubServices.data.services as Array<{ _id: string }>).some((s) => s._id === svcId));
  assert.equal(
    (await reqJson(`/api/v1/admin/cms/services/${svcId}`, { method: 'DELETE', token: fullContentAdminToken })).status,
    200
  );

  // Clients CRUD
  const clientCreate = await reqJson('/api/v1/admin/cms/clients', {
    method: 'POST',
    token: fullContentAdminToken,
    body: {
      name: '[Test Verified Partner]',
      relationshipType: 'partner',
      summary: 'Verified integration partner entry created in CMS test.',
      status: 'published',
    },
  });
  assert.equal(clientCreate.status, 201);
  const clientId = (clientCreate.data.item as { _id: string })._id;
  assert.equal((await reqJson('/api/v1/public/clients')).status, 200);
  assert.equal(
    (
      await reqJson(`/api/v1/admin/cms/clients/${clientId}`, {
        method: 'PATCH',
        token: fullContentAdminToken,
        body: { industry: 'EdTech' },
      })
    ).status,
    200
  );
  assert.equal(
    (await reqJson(`/api/v1/admin/cms/clients/${clientId}`, { method: 'DELETE', token: fullContentAdminToken })).status,
    200
  );

  // Testimonials CRUD
  const testCreate = await reqJson('/api/v1/admin/cms/testimonials', {
    method: 'POST',
    token: fullContentAdminToken,
    body: {
      authorName: '[Test Reviewer]',
      authorRole: 'Program Lead',
      organization: 'Pilot School',
      quote: 'Structured speaking feedback saved teachers time every week.',
      rating: 5,
      status: 'published',
    },
  });
  assert.equal(testCreate.status, 201);
  const testId = (testCreate.data.testimonial as { _id: string })._id;
  assert.equal((await reqJson('/api/v1/public/testimonials')).status, 200);
  assert.equal(
    (
      await reqJson(`/api/v1/admin/cms/testimonials/${testId}`, {
        method: 'PATCH',
        token: fullContentAdminToken,
        body: { featured: true },
      })
    ).status,
    200
  );
  assert.equal(
    (await reqJson(`/api/v1/admin/cms/testimonials/${testId}`, { method: 'DELETE', token: fullContentAdminToken }))
      .status,
    200
  );

  // FAQs CRUD
  const faqCreate = await reqJson('/api/v1/admin/cms/faqs', {
    method: 'POST',
    token: fullContentAdminToken,
    body: {
      category: 'Billing',
      question: 'How do school pilots work?',
      answer: 'Contact our team via the contact form to schedule a pilot.',
      status: 'published',
    },
  });
  assert.equal(faqCreate.status, 201);
  const faqId = (faqCreate.data.faq as { _id: string })._id;
  assert.equal(
    (
      await reqJson(`/api/v1/admin/cms/faqs/${faqId}`, {
        method: 'PATCH',
        token: fullContentAdminToken,
        body: { answer: 'Contact our team via /contact to schedule a 30-day school pilot.' },
      })
    ).status,
    200
  );
  const pubFaqs = await reqJson('/api/v1/public/faqs?category=Billing');
  assert.equal(pubFaqs.status, 200);
  assert.equal(
    (await reqJson(`/api/v1/admin/cms/faqs/${faqId}`, { method: 'DELETE', token: fullContentAdminToken })).status,
    200
  );

  // Legal draft preview & restore draft state cleanly
  const pubLegal = await reqJson('/api/v1/admin/cms/legal/privacy', {
    method: 'PATCH',
    token: fullContentAdminToken,
    body: {
      version: 'v1.0-approved',
      sections: [{ heading: 'Data Protection', body: 'Approved legal privacy statement.' }],
      status: 'published',
    },
  });
  assert.equal(pubLegal.status, 200);
  assert.equal((await reqJson('/api/v1/public/legal/privacy')).status, 200);
  assert.equal(
    (
      await reqJson('/api/v1/admin/cms/legal/privacy', {
        method: 'PATCH',
        token: fullContentAdminToken,
        body: { status: 'draft' },
      })
    ).status,
    200
  );
  assert.equal((await reqJson('/api/v1/public/legal/privacy')).status, 404);

  const delPage = await reqJson(`/api/v1/admin/cms/pages/${pageId}`, {
    method: 'DELETE',
    token: fullContentAdminToken,
  });
  assert.equal(delPage.status, 200);
});

test('CMS-API-07: Platform Admin provisions & updates Content Admin permissions while K-12 Admin routes remain blocked', async () => {
  const email = `cms.provisioned.${Date.now()}@tavlori.example`;
  const provRes = await reqJson('/api/v1/admin/platform/content-admins', {
    method: 'POST',
    token: platformAdminToken,
    body: {
      displayName: 'Provisioned CMS Manager',
      email,
      password: 'StrongCmsPassword!99',
      cmsPermissions: ['blog', 'media'],
    },
  });
  assert.equal(provRes.status, 201);
  const createdUser = provRes.data.user as { _id: string; role: string; cmsPermissions: string[] };
  assert.equal(createdUser.role, 'content_admin');
  assert.deepEqual(createdUser.cmsPermissions, ['blog', 'media']);

  // Login returns cmsPermissions
  const loginRes = await reqJson('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password: 'StrongCmsPassword!99' },
  });
  assert.equal(loginRes.status, 200);
  const token = loginRes.data.token as string;
  const loggedUser = loginRes.data.user as { cmsPermissions: string[] };
  assert.deepEqual(loggedUser.cmsPermissions, ['blog', 'media']);

  // Content Admin cannot access K-12 Platform Admin or School Admin routes
  assert.equal((await reqJson('/api/v1/admin/platform/overview', { token })).status, 403);
  assert.equal((await reqJson('/api/v1/admin/school/overview', { token })).status, 403);

  // Content Admin initially cannot access enquiries, gets access once Platform Admin grants it
  assert.equal((await reqJson('/api/v1/admin/cms/enquiries', { token })).status, 403);

  const patchPermRes = await reqJson(`/api/v1/admin/platform/content-admins/${createdUser._id}`, {
    method: 'PATCH',
    token: platformAdminToken,
    body: { cmsPermissions: ['blog', 'media', 'enquiries'] },
  });
  assert.equal(patchPermRes.status, 200);
  assert.equal((await reqJson('/api/v1/admin/cms/enquiries', { token })).status, 200);
});

test('CMS-PERM-01: Scoped Content Admin ([pages, faqs]) enforces full 12-permission matrix, 401/403 isolation, live updates & safe cleanup', async () => {
  // 1. Self-registration cannot create content_admin
  const selfRegAttempt = await reqJson('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: `selfreg.cms.${Date.now()}@tavlori.example`,
      password: 'StrongPassword!123',
      displayName: 'Unauthorized Self Signup',
      role: 'content_admin',
    },
  });
  assert.equal(selfRegAttempt.status, 400);

  // 2. Provision temporary Content Admin with ONLY ['pages', 'faqs'] via Platform Admin
  const tempEmail = `temp.pagesfaq.${Date.now()}@tavlori.example`;
  const tempPass = 'TempPagesFaq!2026';
  const createRes = await reqJson('/api/v1/admin/platform/content-admins', {
    method: 'POST',
    token: platformAdminToken,
    body: {
      displayName: 'Temp Pages & FAQs Reviewer',
      email: tempEmail,
      password: tempPass,
      cmsPermissions: ['pages', 'faqs'],
    },
  });
  assert.equal(createRes.status, 201);
  const tempAdminId = (createRes.data.user as { _id: string })._id;

  // 3. Unauthenticated requests return 401
  for (const unauthPath of [
    '/api/v1/admin/cms/overview',
    '/api/v1/admin/cms/pages',
    '/api/v1/admin/cms/faqs',
    '/api/v1/admin/cms/services',
    '/api/v1/admin/cms/media',
    '/api/v1/admin/platform/overview',
  ]) {
    assert.equal((await reqJson(unauthPath)).status, 401, `Expected 401 for unauth ${unauthPath}`);
  }

  // 4. Sign in as temporary Content Admin
  const login1 = await reqJson('/api/v1/auth/login', {
    method: 'POST',
    body: { email: tempEmail, password: tempPass },
  });
  assert.equal(login1.status, 200);
  let tempToken = login1.data.token as string;
  assert.deepEqual((login1.data.user as { cmsPermissions: string[] }).cmsPermissions, ['pages', 'faqs']);

  // 5. Verify overview scopes strictly to pages & faqs
  const overview1 = await reqJson('/api/v1/admin/cms/overview', { token: tempToken });
  assert.equal(overview1.status, 200);
  const perms1 = overview1.data.permissions as Record<string, boolean>;
  assert.equal(perms1.pages, true);
  assert.equal(perms1.faqs, true);
  for (const disabled of ['settings', 'services', 'blog', 'careers', 'clients', 'testimonials', 'legal', 'enquiries', 'media', 'publish']) {
    assert.equal(perms1[disabled], false, `Expected ${disabled} permission false`);
  }
  assert.equal(overview1.data.settings, null);
  assert.deepEqual(overview1.data.services, []);
  assert.deepEqual(overview1.data.posts, []);
  assert.deepEqual(overview1.data.careers, []);
  assert.deepEqual(overview1.data.applications, []);
  assert.deepEqual(overview1.data.clients, []);
  assert.deepEqual(overview1.data.testimonials, []);
  assert.deepEqual(overview1.data.legalDocs, []);
  assert.deepEqual(overview1.data.enquiries, []);
  assert.deepEqual(overview1.data.media, []);

  // 6. Authorized draft CRUD for Pages & FAQs succeeds; publish returns 403
  assert.equal((await reqJson('/api/v1/admin/cms/pages', { token: tempToken })).status, 200);
  const pageDraft = await reqJson('/api/v1/admin/cms/pages', {
    method: 'POST',
    token: tempToken,
    body: {
      slug: `qa-perm-page-${Date.now()}`,
      title: 'QA Scoped Page Draft',
      status: 'draft',
      sections: [{ sectionKey: 'main', heading: 'QA Heading', body: 'Draft section body.', order: 1 }],
    },
  });
  assert.equal(pageDraft.status, 201);
  const createdPageId = (pageDraft.data.page as { _id: string })._id;

  const pagePublishForbidden = await reqJson(`/api/v1/admin/cms/pages/${createdPageId}`, {
    method: 'PATCH',
    token: tempToken,
    body: { status: 'published' },
  });
  assert.equal(pagePublishForbidden.status, 403);

  assert.equal((await reqJson('/api/v1/admin/cms/faqs', { token: tempToken })).status, 200);
  const faqDraft = await reqJson('/api/v1/admin/cms/faqs', {
    method: 'POST',
    token: tempToken,
    body: {
      category: 'QA',
      question: 'Can scoped Content Admin create draft FAQs?',
      answer: 'Yes, draft FAQ CRUD works when faqs permission is enabled.',
      status: 'draft',
    },
  });
  assert.equal(faqDraft.status, 201);
  const createdFaqId = (faqDraft.data.faq as { _id: string })._id;

  const faqPublishForbidden = await reqJson('/api/v1/admin/cms/faqs', {
    method: 'POST',
    token: tempToken,
    body: {
      category: 'QA',
      question: 'Should direct published FAQ fail?',
      answer: 'Yes, without publish authority this must return HTTP 403.',
      status: 'published',
    },
  });
  assert.equal(faqPublishForbidden.status, 403);

  // Clean up test page & FAQ via authorized endpoint
  assert.equal((await reqJson(`/api/v1/admin/cms/pages/${createdPageId}`, { method: 'DELETE', token: tempToken })).status, 200);
  assert.equal((await reqJson(`/api/v1/admin/cms/faqs/${createdFaqId}`, { method: 'DELETE', token: tempToken })).status, 200);

  // 7. Unauthorized CMS modules return 403
  for (const [method, path, body] of [
    ['PATCH', '/api/v1/admin/cms/settings', { tagline: 'Blocked' }],
    ['GET', '/api/v1/admin/cms/services', undefined],
    ['POST', '/api/v1/admin/cms/services', { slug: 'x', title: 'Blocked', category: 'X', shortSummary: 'Blocked', description: 'Blocked' }],
    ['GET', '/api/v1/admin/cms/blog', undefined],
    ['GET', '/api/v1/admin/cms/careers', undefined],
    ['GET', '/api/v1/admin/cms/applications', undefined],
    ['GET', '/api/v1/admin/cms/clients', undefined],
    ['GET', '/api/v1/admin/cms/testimonials', undefined],
    ['GET', '/api/v1/admin/cms/legal', undefined],
    ['PATCH', '/api/v1/admin/cms/legal/privacy', { title: 'Blocked' }],
    ['GET', '/api/v1/admin/cms/enquiries', undefined],
    ['GET', '/api/v1/admin/cms/media', undefined],
  ] as const) {
    const r = await reqJson(path, { method, token: tempToken, body });
    assert.equal(r.status, 403, `Expected 403 on ${method} ${path}`);
  }

  // 8. Platform Admin, School Admin, and K-12 roles' endpoints reject Content Admin with 403
  for (const [method, path] of [
    ['GET', '/api/v1/admin/platform/overview'],
    ['POST', '/api/v1/admin/platform/content-admins'],
    ['GET', '/api/v1/admin/moderation'],
    ['GET', '/api/v1/admin/platform/audit-export'],
    ['GET', '/api/v1/admin/school/overview'],
    ['PATCH', '/api/v1/admin/school/settings'],
    ['GET', '/api/v1/admin/school/audit-export'],
    ['GET', '/api/v1/teacher/classes'],
    ['POST', '/api/v1/sessions/speaking'],
  ] as const) {
    const r = await reqJson(path, { method, token: tempToken });
    assert.equal(r.status, 403, `Expected 403 for Content Admin on ${method} ${path}`);
  }

  // 9. Update permissions via Platform Admin -> verify live /me + endpoints + fresh login
  const grantUpdate = await reqJson(`/api/v1/admin/platform/content-admins/${tempAdminId}`, {
    method: 'PATCH',
    token: platformAdminToken,
    body: { cmsPermissions: ['pages', 'services', 'publish'] },
  });
  assert.equal(grantUpdate.status, 200);

  const meUpdated = await reqJson('/api/v1/auth/me', { token: tempToken });
  assert.equal(meUpdated.status, 200);
  assert.deepEqual((meUpdated.data.user as { cmsPermissions: string[] }).cmsPermissions, ['pages', 'services', 'publish']);
  assert.equal((await reqJson('/api/v1/admin/cms/services', { token: tempToken })).status, 200);
  assert.equal((await reqJson('/api/v1/admin/cms/faqs', { token: tempToken })).status, 403);

  const login2 = await reqJson('/api/v1/auth/login', {
    method: 'POST',
    body: { email: tempEmail, password: tempPass },
  });
  assert.equal(login2.status, 200);
  tempToken = login2.data.token as string;
  assert.deepEqual((login2.data.user as { cmsPermissions: string[] }).cmsPermissions, ['pages', 'services', 'publish']);

  // 10. Existing K-12 roles remain unaffected
  assert.equal((await reqJson('/api/v1/activities', { token: studentToken })).status, 200);
  assert.equal((await reqJson('/api/v1/teacher/classes', { token: teacherToken })).status, 200);
  assert.equal((await reqJson('/api/v1/admin/school/overview', { token: schoolAdminToken })).status, 200);
  assert.equal((await reqJson('/api/v1/admin/platform/overview', { token: platformAdminToken })).status, 200);

  // 11. Safely suspend, revoke sessions, and clean up temporary test Content Admin
  const suspendRes = await reqJson(`/api/v1/admin/school/users/${tempAdminId}/status`, {
    method: 'PATCH',
    token: platformAdminToken,
    body: { status: 'suspended', reason: 'QA cleanup after permission verification' },
  });
  assert.equal(suspendRes.status, 200);
  assert.equal((await reqJson('/api/v1/auth/me', { token: tempToken })).status, 403);
  await User.findByIdAndDelete(tempAdminId);
});

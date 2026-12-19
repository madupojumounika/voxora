import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { signAuthToken } from '../middleware/auth.js';
import {
  Activity,
  AuditEvent,
  BlogPost,
  CareerOpening,
  ClientPartner,
  CmsPage,
  FaqItem,
  FeedbackReport,
  LegalDocument,
  PracticeSession,
  RubricVersion,
  School,
  ServiceItem,
  SiteSettings,
  Testimonial,
  User,
} from '../models/index.js';
import { ensureSeedIfEmpty } from '../seed/seedData.js';
import { ensureCmsSeedIfEmpty } from '../seed/cmsSeed.js';
import {
  buildPublicMediaKey,
  buildResumeStorageKey,
  PUBLIC_MEDIA_ROOT,
  resolveSafeUnderRoot,
  RESUME_UPLOAD_ROOT,
} from '../services/mediaStorageService.js';

let server: http.Server;
let baseUrl = '';

let schoolAdminAToken = '';
let platformAdminToken = '';
let contentAdminToken = '';
let schoolASessionId = '';
let schoolAReportId = '';
let schoolBSessionId = '';
let schoolBReportId = '';

before(async () => {
  await connectDB(true);
  const app = createApp();
  server = app.listen(0);
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind Phase 2 test server');
  baseUrl = `http://127.0.0.1:${addr.port}`;

  await ensureSeedIfEmpty();

  const pass = await bcrypt.hash('TestPass123!', 6);
  const [schoolA, schoolB] = await School.create([
    { name: 'Phase2 School A', countryCode: 'US' },
    { name: 'Phase2 School B', countryCode: 'GB' },
  ]);

  const rubric = await RubricVersion.findOne({ status: 'published' });
  assert.ok(rubric);

  const act = await Activity.findOne({ publishedStatus: 'published' });
  assert.ok(act);

  const uniq = Date.now();
  const [stuA, stuB, saA, pa] = await User.create([
    {
      schoolId: schoolA._id,
      email: `p2.sa.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'student',
      displayName: 'P2 Student A',
      consentStatus: 'granted',
    },
    {
      schoolId: schoolB._id,
      email: `p2.sb.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'student',
      displayName: 'P2 Student B',
      consentStatus: 'granted',
    },
    {
      schoolId: schoolA._id,
      email: `p2.adm.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'school_admin',
      displayName: 'P2 School Admin A',
      consentStatus: 'granted',
    },
    {
      schoolId: null,
      email: `p2.pa.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'platform_admin',
      displayName: 'P2 Platform Admin',
      consentStatus: 'granted',
    },
  ]);

  const [sessA, sessB] = await PracticeSession.create([
    { studentId: stuA._id, schoolId: schoolA._id, activityId: act._id, mode: 'speaking', status: 'completed' },
    { studentId: stuB._id, schoolId: schoolB._id, activityId: act._id, mode: 'speaking', status: 'completed' },
  ]);

  const [repA, repB] = await FeedbackReport.create([
    {
      sessionId: sessA._id,
      rubricVersionId: rubric._id,
      rubricVersionCode: rubric.versionCode,
      delivery: { status: 'not_assessed', reasonIfNotAssessed: 'typed_input', paceWpm: null, fillerCount: null, indicator: 'Not Assessed', observation: 'Typed' },
      contentDimensions: [],
      whatWorked: ['Clear claim'],
      oneImprovement: 'Add example',
      practiceSuggestion: 'Retry',
      modelMeta: { providerModel: 'test', promptVersion: 'test', evaluatedAt: new Date() },
    },
    {
      sessionId: sessB._id,
      rubricVersionId: rubric._id,
      rubricVersionCode: rubric.versionCode,
      delivery: { status: 'not_assessed', reasonIfNotAssessed: 'typed_input', paceWpm: null, fillerCount: null, indicator: 'Not Assessed', observation: 'Typed' },
      contentDimensions: [],
      whatWorked: ['Clear claim'],
      oneImprovement: 'Add example',
      practiceSuggestion: 'Retry',
      modelMeta: { providerModel: 'test', promptVersion: 'test', evaluatedAt: new Date() },
    },
  ]);

  schoolASessionId = sessA._id.toString();
  schoolAReportId = repA._id.toString();
  schoolBSessionId = sessB._id.toString();
  schoolBReportId = repB._id.toString();

  schoolAdminAToken = signAuthToken(saA._id.toString(), 'school_admin');
  platformAdminToken = signAuthToken(pa._id.toString(), 'platform_admin');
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

test('SEC-01: CORS allows allowlisted frontend origin and denies untrusted origins', async () => {
  const allowedRes = await fetch(`${baseUrl}/api/v1/health`, {
    headers: { Origin: 'http://localhost:3000' },
  });
  assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'http://localhost:3000');

  const blockedRes = await fetch(`${baseUrl}/api/v1/health`, {
    headers: { Origin: 'https://untrusted-attacker.example' },
  });
  assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);
});

test('SEC-02: School Admin session & feedback endpoints enforce strict tenant isolation (403 + AuditEvent)', async () => {
  const ownSession = await fetch(`${baseUrl}/api/v1/sessions/${schoolASessionId}`, {
    headers: { Authorization: `Bearer ${schoolAdminAToken}` },
  });
  assert.equal(ownSession.status, 200);

  const crossSession = await fetch(`${baseUrl}/api/v1/sessions/${schoolBSessionId}`, {
    headers: { Authorization: `Bearer ${schoolAdminAToken}` },
  });
  assert.equal(crossSession.status, 403);

  const ownReport = await fetch(`${baseUrl}/api/v1/sessions/feedback/${schoolAReportId}`, {
    headers: { Authorization: `Bearer ${schoolAdminAToken}` },
  });
  assert.equal(ownReport.status, 200);

  const crossReport = await fetch(`${baseUrl}/api/v1/sessions/feedback/${schoolBReportId}`, {
    headers: { Authorization: `Bearer ${schoolAdminAToken}` },
  });
  assert.equal(crossReport.status, 403);

  const audit = await AuditEvent.findOne({ action: 'rbac.access_denied', resourceId: schoolBSessionId });
  assert.ok(audit);
});

test('SEC-03: Content Admin has no default seeded account, is provisioned only by Platform Admin, and cannot access K-12 data', async () => {
  const seededContentAdmins = await User.countDocuments({ role: 'content_admin' });
  assert.equal(seededContentAdmins, 0);

  const selfSignupRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      displayName: 'Rogue Editor',
      email: `rogue.${Date.now()}@test.edu`,
      password: 'Password123!',
      role: 'content_admin',
    }),
  });
  assert.equal(selfSignupRes.status, 400);

  const provEmail = `editor.${Date.now()}@tavlori.example`;
  const provRes = await fetch(`${baseUrl}/api/v1/admin/platform/content-admins`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${platformAdminToken}`,
    },
    body: JSON.stringify({
      displayName: 'CMS Editor',
      email: provEmail,
      password: 'StrongEditorPassword!99',
      cmsPermissions: ['pages', 'blog', 'media', 'publish'],
    }),
  });
  assert.equal(provRes.status, 201);
  const provJson = (await provRes.json()) as { user: { _id: string; role: string } };
  assert.equal(provJson.user.role, 'content_admin');

  contentAdminToken = signAuthToken(provJson.user._id, 'content_admin');

  const k12SessionCheck = await fetch(`${baseUrl}/api/v1/sessions/${schoolASessionId}`, {
    headers: { Authorization: `Bearer ${contentAdminToken}` },
  });
  assert.equal(k12SessionCheck.status, 403);

  const schoolConsoleCheck = await fetch(`${baseUrl}/api/v1/admin/school/overview`, {
    headers: { Authorization: `Bearer ${contentAdminToken}` },
  });
  assert.equal(schoolConsoleCheck.status, 403);

  const platformConsoleCheck = await fetch(`${baseUrl}/api/v1/admin/platform/overview`, {
    headers: { Authorization: `Bearer ${contentAdminToken}` },
  });
  assert.equal(platformConsoleCheck.status, 403);
});

test('CMS-01: CMS seed populates clean content across pages, keeps legal docs unpublished, and stays idempotent', async () => {
  const settings = await SiteSettings.findOne({ singletonKey: 'tavlori-site' });
  assert.ok(settings);
  assert.equal(settings.brandName, 'Tavlori');
  assert.equal(settings.tagline, 'Empowering Every Voice. Building Confident Communicators.');
  assert.equal(settings.contactEmail, 'care@tavlori.cv');
  assert.equal((settings as unknown as { supportPhone?: unknown }).supportPhone, undefined);
  assert.ok(settings.businessAddress.length > 0);
  assert.ok(settings.businessHours.length > 0);

  const pageCount = await CmsPage.countDocuments();
  assert.equal(pageCount, 10);

  const aboutPage = await CmsPage.findOne({ slug: 'about' });
  assert.ok((aboutPage?.sections?.length ?? 0) >= 4);

  const serviceCount = await ServiceItem.countDocuments();
  assert.ok(serviceCount >= 6);

  const blogCount = await BlogPost.countDocuments();
  assert.ok(blogCount >= 4);

  const careerCount = await CareerOpening.countDocuments();
  assert.ok(careerCount >= 2);
  const openCareer = await CareerOpening.findOne({ status: 'open' });
  assert.ok(openCareer);

  const clientCount = await ClientPartner.countDocuments();
  assert.ok(clientCount >= 2);

  const testimonialCount = await Testimonial.countDocuments();
  assert.ok(testimonialCount >= 3);

  const faqCount = await FaqItem.countDocuments();
  assert.ok(faqCount >= 6);

  const legalPage = await CmsPage.findOne({ slug: 'legal' });
  assert.equal(legalPage?.status, 'draft');

  const privacy = await LegalDocument.findOne({ docType: 'privacy' });
  const terms = await LegalDocument.findOne({ docType: 'terms' });
  assert.equal(privacy?.status, 'draft');
  assert.equal(terms?.status, 'draft');

  // Verify idempotency when re-running CMS & platform seeders
  const secondCmsSeed = await ensureCmsSeedIfEmpty();
  const secondFullSeed = await ensureSeedIfEmpty();
  assert.equal(secondCmsSeed, false);
  assert.equal(secondFullSeed, false);
  assert.equal(await CmsPage.countDocuments(), 10);
  assert.equal(await ServiceItem.countDocuments(), serviceCount);
  assert.equal(await BlogPost.countDocuments(), blogCount);
  assert.equal(await FaqItem.countDocuments(), faqCount);
});

test('SEC-04: Public media and resume storage paths remain strictly isolated and reject traversal', () => {
  assert.notEqual(PUBLIC_MEDIA_ROOT, RESUME_UPLOAD_ROOT);
  assert.ok(PUBLIC_MEDIA_ROOT.endsWith(path.join('uploads', 'public')));
  assert.ok(RESUME_UPLOAD_ROOT.endsWith(path.join('uploads', 'resumes')));

  const mediaKey = buildPublicMediaKey('image', 'image/png');
  const resumeKey = buildResumeStorageKey('opening-1', 'application/pdf');
  assert.ok(mediaKey.endsWith('.png'));
  assert.ok(resumeKey.endsWith('.pdf'));

  assert.throws(() => resolveSafeUnderRoot(PUBLIC_MEDIA_ROOT, '../../private/secret.webm'));
  assert.throws(() => resolveSafeUnderRoot(RESUME_UPLOAD_ROOT, '../public/banner.png'));
  assert.throws(() => buildResumeStorageKey('opening-1', 'text/javascript'));
  assert.throws(() => buildPublicMediaKey('image', 'application/x-msdownload'));
});

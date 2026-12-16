import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { signAuthToken } from '../middleware/auth.js';
import {
  Activity,
  PracticeSession,
  RubricVersion,
  School,
  Submission,
  User,
} from '../models/index.js';
import { runRetentionPurge } from '../services/retentionService.js';

let server: http.Server;
let baseUrl = '';
let studentAToken = '';
let studentBToken = '';
let teacherAToken = '';
let teacherBToken = '';
let activityId = '';
let studentAId = '';
let schoolId = '';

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
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind saas test server');
  baseUrl = `http://127.0.0.1:${addr.port}`;

  const pass = await bcrypt.hash('TestPass123!', 6);
  const school = await School.create({ name: 'SaaS Test School', countryCode: 'US' });
  schoolId = school._id.toString();

  const rubric = await RubricVersion.create({
    versionCode: `v1-saas-${Date.now()}`,
    gradeBand: 'lower_secondary',
    status: 'published',
    dimensions: [],
  });

  const activity = await Activity.create({
    type: 'speaking',
    title: 'SaaS Verification Prompt',
    promptText: 'Why do school clubs help build leadership skills?',
    gradeBand: 'lower_secondary',
    rubricVersionId: rubric._id,
    publishedStatus: 'published',
  });
  activityId = activity._id.toString();

  const uniq = Date.now();
  const [stuA, stuB, tchA, tchB] = await User.create([
    {
      schoolId: school._id,
      email: `saas.sa.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'student',
      displayName: 'SaaS Student A',
      gradeBand: 'lower_secondary',
      onboardingCompleted: true,
      consentStatus: 'granted',
    },
    {
      schoolId: school._id,
      email: `saas.sb.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'student',
      displayName: 'SaaS Student B',
      gradeBand: 'lower_secondary',
      onboardingCompleted: true,
      consentStatus: 'granted',
    },
    {
      schoolId: school._id,
      email: `saas.ta.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'teacher',
      displayName: 'SaaS Teacher A',
      consentStatus: 'granted',
    },
    {
      schoolId: school._id,
      email: `saas.tb.${uniq}@test.edu`,
      passwordHash: pass,
      role: 'teacher',
      displayName: 'SaaS Teacher B',
      consentStatus: 'granted',
    },
  ]);

  studentAId = stuA._id.toString();
  studentAToken = signAuthToken(stuA._id.toString(), 'student');
  studentBToken = signAuthToken(stuB._id.toString(), 'student');
  teacherAToken = signAuthToken(tchA._id.toString(), 'teacher');
  teacherBToken = signAuthToken(tchB._id.toString(), 'teacher');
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

test('SAAS-01: Argument Lab CRUD, Socratic coaching, ownership 403, and delete', async () => {
  const created = await reqJson('/api/v1/arguments', {
    method: 'POST',
    token: studentAToken,
    body: {
      title: 'Debate Case',
      claim: 'Schools should fund student debate clubs because public speaking builds civic confidence.',
      reason: 'Students learn to listen respectfully and support ideas with facts.',
      evidence: '',
      counterargument: '',
      rebuttal: '',
    },
  });
  assert.equal(created.status, 201);
  const draftId = (created.data.draft as { _id: string })._id;

  const otherCoach = await reqJson(`/api/v1/arguments/${draftId}/coach`, {
    method: 'POST',
    token: studentBToken,
  });
  assert.equal(otherCoach.status, 403);

  const coachRes = await reqJson(`/api/v1/arguments/${draftId}/coach`, {
    method: 'POST',
    token: studentAToken,
  });
  assert.equal(coachRes.status, 200);
  const coaching = coachRes.data.coaching as { readinessScore: number; hints: unknown[] };
  assert.equal(coaching.hints.length, 5);
  assert.equal(coaching.readinessScore, 40);

  const otherDel = await reqJson(`/api/v1/arguments/${draftId}`, {
    method: 'DELETE',
    token: studentBToken,
  });
  assert.equal(otherDel.status, 403);

  const delRes = await reqJson(`/api/v1/arguments/${draftId}`, {
    method: 'DELETE',
    token: studentAToken,
  });
  assert.equal(delRes.status, 200);
});

test('SAAS-02: Teacher class creation, student join/remove, analytics, CSV export, and assignment CRUD', async () => {
  const clsRes = await reqJson('/api/v1/teacher/classes', {
    method: 'POST',
    token: teacherAToken,
    body: { name: 'Grade 8 Speech Lab', gradeBand: 'lower_secondary' },
  });
  assert.equal(clsRes.status, 201);
  const classId = (clsRes.data.classroom as { _id: string })._id;
  const inviteCode = clsRes.data.inviteCode as string;

  const joinRes = await reqJson('/api/v1/auth/join-code', {
    method: 'POST',
    token: studentAToken,
    body: { inviteCode },
  });
  assert.equal(joinRes.status, 200);

  const assignRes = await reqJson('/api/v1/teacher/assignments', {
    method: 'POST',
    token: teacherAToken,
    body: { classroomId: classId, activityId, status: 'active' },
  });
  assert.equal(assignRes.status, 201);
  const assignId = (assignRes.data.assignment as { _id: string })._id;

  const patchAssign = await reqJson(`/api/v1/teacher/assignments/${assignId}`, {
    method: 'PATCH',
    token: teacherAToken,
    body: { status: 'closed', allowTyped: true },
  });
  assert.equal(patchAssign.status, 200);
  assert.equal((patchAssign.data.assignment as { status: string }).status, 'closed');

  const overview = await reqJson('/api/v1/teacher/classes', { token: teacherAToken });
  assert.equal(overview.status, 200);
  const analytics = overview.data.analytics as { totalClasses: number; totalStudents: number };
  assert.equal(analytics.totalClasses, 1);
  assert.equal(analytics.totalStudents, 1);

  const csvRes = await fetch(`${baseUrl}/api/v1/teacher/classes/${classId}/export`, {
    headers: { Authorization: `Bearer ${teacherAToken}` },
  });
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.ok(csvText.includes('SaaS Student A'));

  const crossTeacherExport = await fetch(`${baseUrl}/api/v1/teacher/classes/${classId}/export`, {
    headers: { Authorization: `Bearer ${teacherBToken}` },
  });
  assert.equal(crossTeacherExport.status, 403);

  const delAssign = await reqJson(`/api/v1/teacher/assignments/${assignId}`, {
    method: 'DELETE',
    token: teacherAToken,
  });
  assert.equal(delAssign.status, 200);

  const removeStudent = await reqJson(`/api/v1/teacher/classes/${classId}/students/${studentAId}`, {
    method: 'DELETE',
    token: teacherAToken,
  });
  assert.equal(removeStudent.status, 200);
});

test('SAAS-03: Retention purge removes expired audio keys while preserving non-expired submissions', async () => {
  const sessExpired = await PracticeSession.create({
    studentId: studentAId,
    schoolId,
    activityId,
    mode: 'speaking',
    status: 'completed',
  });
  const sessFresh = await PracticeSession.create({
    studentId: studentAId,
    schoolId,
    activityId,
    mode: 'speaking',
    status: 'completed',
  });

  await Submission.create([
    {
      sessionId: sessExpired._id,
      inputMode: 'audio',
      verifiedTranscript: 'Expired audio test transcript',
      privateAudioKey: `private/schools/${schoolId}/sessions/expired.webm`,
      retentionUntil: new Date(Date.now() - 86400 * 1000),
    },
    {
      sessionId: sessFresh._id,
      inputMode: 'audio',
      verifiedTranscript: 'Fresh audio test transcript',
      privateAudioKey: `private/schools/${schoolId}/sessions/fresh.webm`,
      retentionUntil: new Date(Date.now() + 86400 * 1000 * 10),
    },
  ]);

  const result = await runRetentionPurge(null);
  assert.equal(result.purgedCount, 1);

  const expiredSub = await Submission.findOne({ sessionId: sessExpired._id });
  const freshSub = await Submission.findOne({ sessionId: sessFresh._id });
  assert.equal(expiredSub?.privateAudioKey, null);
  assert.ok(freshSub?.privateAudioKey);
});

import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { ensureSeedIfEmpty } from '../seed/seedData.js';

let server: http.Server;
let baseUrl = '';

before(async () => {
  await connectDB(true);
  const app = createApp();
  server = app.listen(0);
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind auth test server');
  baseUrl = `http://127.0.0.1:${addr.port}`;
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

test('AUTH-01: Concurrent ensureSeedIfEmpty + POST /api/v1/auth/login succeeds for seeded School Admin', async () => {
  await Promise.all([ensureSeedIfEmpty(), ensureSeedIfEmpty()]);

  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'schooladmin@k12studio.edu',
      password: 'DemoPass123!',
    }),
  });

  const data = (await res.json()) as {
    token?: string;
    user?: { email: string; role: string; schoolId: string | null; schoolName: string | null };
  };

  assert.equal(res.status, 200);
  assert.ok(data.token);
  assert.equal(data.user?.email, 'schooladmin@k12studio.edu');
  assert.equal(data.user?.role, 'school_admin');
  assert.ok(data.user?.schoolId);
  assert.equal(data.user?.schoolName, 'Oakridge International Academy');

  const setCookie = res.headers.get('set-cookie') || '';
  assert.ok(setCookie.includes('k12_token='));

  const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
    headers: { Authorization: `Bearer ${data.token}` },
  });
  assert.equal(meRes.status, 200);

  const overviewRes = await fetch(`${baseUrl}/api/v1/admin/school/overview`, {
    headers: { Authorization: `Bearer ${data.token}` },
  });
  assert.equal(overviewRes.status, 200);
});

test('AUTH-02: POST /api/v1/auth/login rejects invalid credentials and malformed inputs cleanly', async () => {
  const badPasswordRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'schooladmin@k12studio.edu',
      password: 'WrongPassword!',
    }),
  });
  const badPasswordData = (await badPasswordRes.json()) as { error?: { code: string } };
  assert.equal(badPasswordRes.status, 401);
  assert.equal(badPasswordData.error?.code, 'UNAUTHORIZED');

  const unknownEmailRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'nobody@k12studio.edu',
      password: 'DemoPass123!',
    }),
  });
  assert.equal(unknownEmailRes.status, 401);

  const malformedRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'not-an-email',
      password: '12',
    }),
  });
  const malformedData = (await malformedRes.json()) as { error?: { code: string } };
  assert.equal(malformedRes.status, 400);
  assert.equal(malformedData.error?.code, 'VALIDATION_ERROR');
});

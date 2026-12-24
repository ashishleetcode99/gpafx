import { brevo } from './helpers/offline.js'; // first: keeps this test away from the real database and Brevo
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  revokeToken,
  requireAuth,
  requireRole,
} from '../src/middleware/auth.middleware.js';
import authRoutes from '../src/routes/auth.routes.js';
import enrollmentRoutes from '../src/routes/enrollment.routes.js';
import settingsRoutes from '../src/routes/settings.routes.js';
import { db } from '../src/data/dbStore.js';

after(() => mongoose.disconnect());

function createTestServer() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/enrollments', enrollmentRoutes);
  app.use('/api/settings', settingsRoutes);
  return app;
}

test('Password hashing & timing-safe verification', () => {
  const hash = hashPassword('StrongPass!2026');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('StrongPass!2026', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);
});

test('JWT-style HMAC token signing, verification, and revocation', () => {
  const token = signToken({ id: 'usr_test', email: 'test@example.com', role: 'student' });
  const decoded = verifyToken(token);
  assert.equal(decoded.sub, 'usr_test');
  assert.equal(decoded.role, 'student');

  // Tampered token must fail
  const tampered = token.slice(0, -4) + 'aaaa';
  assert.equal(verifyToken(tampered), null);

  // Revoked token must fail
  revokeToken(token);
  assert.equal(verifyToken(token), null);
});

test('HTTP Auth & RBAC integration: login, registration least-privilege, privilege escalation prevention, and horizontal isolation', async () => {
  const app = createTestServer();
  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Unauthenticated access to admin endpoint must return 401
    const unauthUsers = await fetch(`${base}/api/auth/users`);
    assert.equal(unauthUsers.status, 401);

    // 2. Public registration even if client passes role="admin" must force role="student"
    const testEmail = `qa_student_${Date.now()}@example.com`;
    const regRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'QA Student',
        email: testEmail,
        password: 'Password123!',
        role: 'admin',
      }),
    });
    assert.equal(regRes.status, 202);
    const { data: signup } = await regRes.json();
    const verifyRes = await fetch(`${base}/api/auth/register/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ signupId: signup.signupId, otp: brevo.lastCode(testEmail), role: 'admin' }),
    });
    assert.equal(verifyRes.status, 201);
    const regJson = await verifyRes.json();
    assert.equal(regJson.data.role, 'student');
    assert.equal(regJson.data.passwordHash, undefined);
    const studentToken = regJson.token;

    // 3. Invalid password login must return 401
    const badLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'WrongPassword!' }),
    });
    assert.equal(badLogin.status, 401);

    // 4. Valid login must return 200 and token
    const goodLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'Password123!' }),
    });
    assert.equal(goodLogin.status, 200);

    // 5. Student cannot access Admin endpoints (403 Forbidden)
    const studentTryUsers = await fetch(`${base}/api/auth/users`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentTryUsers.status, 403);

    const studentTrySettings = await fetch(`${base}/api/settings/payment`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${studentToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ upiId: 'attacker@upi' }),
    });
    assert.equal(studentTrySettings.status, 403);

    // 6. Student cannot escalate own role via profile update
    const profilePatch = await fetch(`${base}/api/auth/users/${regJson.data.id}/profile`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${studentToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'admin', name: 'QA Student Updated' }),
    });
    assert.equal(profilePatch.status, 200);
    const patchedJson = await profilePatch.json();
    assert.equal(patchedJson.data.role, 'student');
    assert.equal(patchedJson.data.name, 'QA Student Updated');

    // 7. Horizontal isolation: student requesting ?userId=std_1 only receives their own enrollments (0)
    const enrRes = await fetch(`${base}/api/enrollments?userId=std_1`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(enrRes.status, 200);
    const enrJson = await enrRes.json();
    assert.equal(enrJson.count, 0);

    // 8. Leaving a login in one tab keeps it working in the other tab, but clears the cookie
    const tabLogout = await fetch(`${base}/api/auth/logout?thisTabOnly=1`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(tabLogout.status, 200);
    assert.match(tabLogout.headers.get('set-cookie'), /^gpa_token=;/);
    const otherTab = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(otherTab.status, 200);

    // 9. Logout invalidates the session token
    const logoutRes = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(afterLogout.status, 401);

    // Clean up temporary QA test user from data.json
    db.data.users = db.data.users.filter((u) => u.email !== testEmail);
    db.save();
  } finally {
    server.close();
  }
});

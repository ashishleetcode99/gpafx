import { brevo } from './helpers/offline.js';
import test, { after, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import authRoutes from '../src/routes/auth.routes.js';
import { db } from '../src/data/dbStore.js';
import { hashPassword, signToken } from '../src/middleware/auth.middleware.js';

const PASSWORD = 'Unique-pass-1';
const user = (id, role) => ({ id, role, name: id, email: `${id}@example.com`, passwordHash: hashPassword(PASSWORD) });
const wrong = (code) => (code === '111111' ? '222222' : '111111');
let server;
let base;

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
}
const post = (path, body, token) => call('POST', path, body, token);
const signup = (email, extra) => post('/register', { name: 'New Student', email, password: PASSWORD, ...extra });
const verify = (signupId, otp) => post('/register/verify', { signupId, otp });
const login = (email, password = PASSWORD) => post('/login', { email, password });

before(() => {
  db.data = {
    ...structuredClone(db.data),
    users: [user('alice', 'student'), user('dave', 'student'), user('boss', 'admin')],
    auditLogs: [],
  };
  const app = express();
  app.use(express.json());
  app.use(authRoutes);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('signup creates the account only after the emailed code is verified', async () => {
  const email = 'new@example.com';
  const started = await signup(' New@Example.com ', { role: 'admin' });
  assert.equal(started.status, 202);
  assert.equal(started.token, undefined);
  assert.equal(db.getUserByEmail(email), undefined);
  assert.equal((await login(email)).status, 401);

  const [mail] = brevo.sentTo(email);
  assert.equal(mail.sender.email, 'sender@example.com');
  assert.equal(mail.apiKey, 'test-key');
  const code = brevo.lastCode(email);
  assert.ok(!JSON.stringify(started).includes(code));

  assert.equal((await verify(started.data.signupId, wrong(code))).status, 400);
  assert.equal(db.getUserByEmail(email), undefined);

  const done = await verify(started.data.signupId, code);
  assert.equal(done.status, 201);
  assert.equal(done.data.role, 'student');
  assert.equal(done.data.passwordHash, undefined);
  assert.equal((await call('GET', '/me', null, done.token)).data.email, email);
  assert.equal((await login(email)).status, 200);
  assert.equal((await verify(started.data.signupId, code)).status, 400); // a code works once
});

test('signup refuses bad details, and an email that already has an account', async () => {
  assert.equal((await signup('not-an-email')).status, 400);
  assert.equal((await signup('short@example.com', { password: 'short' })).status, 400);
  assert.equal((await signup('alice@example.com')).status, 409);
  assert.equal(brevo.sentTo('alice@example.com').length, 0);
});

test('codes stop after 5 wrong tries and after 10 minutes', async () => {
  const guessed = await signup('guess@example.com');
  const code = brevo.lastCode('guess@example.com');
  for (let i = 0; i < 5; i += 1) await verify(guessed.data.signupId, wrong(code));
  assert.equal((await verify(guessed.data.signupId, code)).status, 400);

  const late = await signup('late@example.com');
  mock.timers.enable({ apis: ['Date'], now: Date.now() + 10 * 60 * 1000 + 1 });
  try {
    assert.equal((await verify(late.data.signupId, brevo.lastCode('late@example.com'))).status, 400);
  } finally {
    mock.timers.reset();
  }
  assert.equal(db.getUserByEmail('late@example.com'), undefined);
});

test('a second code needs a one minute wait, but a failed email can be retried at once', async () => {
  assert.equal((await signup('again@example.com')).status, 202);
  const tooSoon = await signup('again@example.com');
  assert.equal(tooSoon.status, 429);
  assert.ok(tooSoon.retryAfterSeconds <= 60);

  brevo.failing = true;
  assert.equal((await signup('retry@example.com')).status, 502);
  brevo.failing = false;
  assert.equal((await signup('retry@example.com')).status, 202);
});

test('forgot password sets a new password and signs out old sessions', async () => {
  const email = 'alice@example.com';
  const oldToken = signToken(db.getUserById('alice'));
  await new Promise((resolve) => { setTimeout(resolve, 5); });
  assert.equal((await post('/send-otp', { contact: email, purpose: 'reset' })).status, 200);
  const otp = brevo.lastCode(email);

  assert.equal((await post('/verify-otp', { contact: email, otp })).status, 400); // a reset code cannot sign in
  assert.equal((await post('/reset-password', { email, otp: wrong(otp), newPassword: 'Changed-pass-2' })).status, 400);
  assert.equal((await post('/reset-password', { email, otp, newPassword: 'short' })).status, 400);
  assert.equal((await post('/reset-password', { email, otp, newPassword: 'Changed-pass-2' })).status, 200);

  assert.equal((await call('GET', '/me', null, oldToken)).status, 401);
  assert.equal((await login(email)).status, 401);
  assert.equal((await login(email, 'Changed-pass-2')).status, 200);
});

test('the sign-in code works once', async () => {
  const email = 'dave@example.com';
  await post('/send-otp', { contact: email });
  const otp = brevo.lastCode(email);
  assert.equal((await post('/reset-password', { email, otp, newPassword: 'Changed-pass-2' })).status, 400);
  const res = await post('/verify-otp', { contact: email, otp });
  assert.equal(res.data.id, 'dave');
  assert.equal((await post('/verify-otp', { contact: email, otp })).status, 400);
});

test('unknown emails and admins get the same answer as anyone else, but no code', async () => {
  for (const purpose of ['login', 'reset']) {
    for (const contact of ['nobody@example.com', 'boss@example.com']) {
      assert.equal((await post('/send-otp', { contact, purpose })).status, 200);
      assert.equal(brevo.sentTo(contact).length, 0);
    }
  }
});

test('an admin can still create a teacher with a first password', async () => {
  const token = signToken(db.getUserById('boss'));
  const made = await post('/users', { name: 'T', email: 'teach@example.com', password: 'First-pass-1', role: 'teacher' }, token);
  assert.equal(made.status, 201);
  const signedIn = await login('teach@example.com', 'First-pass-1');
  assert.equal(signedIn.status, 200);
  assert.equal(signedIn.data.mustChangePassword, true);
});

test('without Brevo details a production server refuses instead of pretending', async () => {
  const env = { ...process.env };
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.BREVO_API_KEY;
    assert.equal((await signup('prod@example.com')).status, 502);
  } finally {
    process.env = env;
  }
});

test('with only an SMTP key the code goes out over encrypted SMTP', async () => {
  const env = { ...process.env };
  try {
    Object.assign(process.env, { BREVO_API_KEY: '', BREVO_SMTP_LOGIN: 'login@example.com', BREVO_SMTP_KEY: 'smtp-test-key' });
    assert.equal((await signup('smtp@example.com')).status, 202);
  } finally {
    process.env = env;
  }
  const [{ options, mail }] = brevo.smtp;
  assert.equal(options.requireTLS, true);
  assert.deepEqual(options.auth, { user: 'login@example.com', pass: 'smtp-test-key' });
  assert.equal(mail.to, 'smtp@example.com');
  assert.equal(mail.from.address, 'sender@example.com');
  assert.equal(brevo.sentTo('smtp@example.com').length, 0);
});

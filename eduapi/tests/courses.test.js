import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

// Point at an unreachable database before anything loads .env, so these tests
// can never read or write the real MongoDB.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/test?serverSelectionTimeoutMS=200';

// dbStore writes data.json while loading, so stub the write before importing it
const { default: fs } = await import('node:fs');
fs.writeFileSync = () => {};

const { default: mongoose } = await import('mongoose');
const routes = {
  auth: (await import('../src/routes/auth.routes.js')).default,
  courses: (await import('../src/routes/course.routes.js')).default,
  coupons: (await import('../src/routes/coupon.routes.js')).default,
  enrollments: (await import('../src/routes/enrollment.routes.js')).default,
  'mock-tests': (await import('../src/routes/mockTest.routes.js')).default,
  notes: (await import('../src/routes/notes.routes.js')).default,
  notifications: (await import('../src/routes/notification.routes.js')).default,
  teacher: (await import('../src/routes/teacher.routes.js')).default,
};
const { db } = await import('../src/data/dbStore.js');
const { signToken } = await import('../src/middleware/auth.middleware.js');

const LINK = 'https://www.youtube.com/watch?v=abcdefghijk';
const PHOTO = 'data:image/png;base64,iVBORw0KGgo=';
const lecture = { title: 'Paid lecture', youtubeUrl: LINK };
const user = (id, role) => ({ id, role, name: `Name of ${id}`, email: `${id}@example.com` });
const tokens = {};
let server;
let base;
let utr = 100000000000;

async function call(method, path, as, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
}
const get = (path, as) => call('GET', path, as);
const post = (path, as, body) => call('POST', path, as, body);

const pay = (as, courseId, extra) => post('/enrollments/submit-payment', as, { courseId, utrNumber: String(++utr), ...extra });
const decide = (enrollment, status, notes) => call('PATCH', `/enrollments/${enrollment.id}/status`, 'boss', { status, notes });
async function buy(as, courseId) {
  const paid = await pay(as, courseId);
  assert.equal(paid.status, 201, paid.message);
  assert.equal((await decide(paid.data, 'APPROVED')).status, 200);
}
const canWatch = async (as, id) => Boolean((await get(`/courses/${id}`, as)).data?.videos?.[0]?.youtubeUrl);
const listed = async (path, as) => (await get(path, as)).data.map((item) => item.id);

const course = (id, instructorId, extra) => ({
  id, slug: `${id}-slug`, title: id, price: 100000, isPublished: true, instructorId,
  videos: [{ id: `${id}-v`, ...lecture }], ...extra,
});

before(async () => {
  const users = [
    ...['asha', 'bala', 'chand', 'dev', 'esha', 'fara'].map((id) => user(id, 'student')),
    user('ravi', 'teacher'), user('sita', 'teacher'), user('boss', 'admin'),
  ];
  db.save = () => {};
  db.data = {
    users,
    // ravi1 and sita1 were saved before approvals existed
    courses: [course('ravi1', 'ravi'), course('sita1', 'sita'), course('full', null, { courseType: 'FULL', videos: [] })],
    enrollments: [], mockTests: [], testAttempts: [], examSessions: [], notes: [], teacherVideos: [],
    notifications: [], coupons: [], auditLogs: [],
  };
  users.forEach((u) => { tokens[u.id] = signToken(u); });
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  Object.entries(routes).forEach(([path, router]) => app.use(`/${path}`, router));
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('a teacher\'s course reaches the website only after an admin approves it', async () => {
  const made = await post('/courses', 'ravi', {
    title: 'गणित', price: 50000, instructorId: 'sita', approvalStatus: 'APPROVED', courseType: 'FULL',
  });
  assert.equal(made.status, 201);
  const { id } = made.data;
  assert.deepEqual([made.data.instructorId, made.data.approvalStatus, made.data.courseType], ['ravi', 'DRAFT', 'TEACHER']);
  assert.ok(made.data.slug);

  const hidden = async () => {
    for (const as of [undefined, 'asha', 'sita']) {
      assert.ok(!(await listed('/courses', as)).includes(id));
      assert.equal((await get(`/courses/${id}`, as)).status, 404);
    }
    assert.equal((await pay('asha', id)).status, 404);
  };
  await hidden();

  assert.equal((await post(`/courses/${id}/submit`, 'ravi')).status, 400, 'needs a lecture');
  assert.equal((await call('PUT', `/courses/${id}/lectures`, 'ravi', { lectures: [lecture] })).status, 200);
  assert.equal((await post(`/courses/${id}/submit`, 'sita')).status, 403);
  const early = await post(`/courses/${id}/submit`, 'ravi');
  assert.equal(early.status, 400);
  assert.match(early.message, /Course photo.*Description.*3 lectures.*profile/);
  await call('PUT', `/courses/${id}`, 'ravi', { thumbnailUrl: PHOTO, description: 'd'.repeat(100), highlights: ['a', 'b', 'c'] });
  await call('PUT', `/courses/${id}/lectures`, 'ravi', { lectures: [lecture, lecture, lecture] });
  const unfinished = (await get('/courses/mine', 'ravi')).data.find((c) => c.id === id).checklist.filter((item) => !item.done);
  assert.deepEqual(unfinished.map((item) => item.section), ['profile', 'profile']);
  assert.equal((await call('PUT', '/auth/users/ravi/profile', 'sita', { bio: 'x' })).status, 403);
  await call('PUT', '/auth/users/ravi/profile', 'ravi', { profileImage: PHOTO, bio: 'b'.repeat(50), designation: 'Maths teacher' });
  assert.equal((await post(`/courses/${id}/submit`, 'ravi')).status, 200);
  await hidden();
  assert.equal((await call('PUT', `/courses/${id}`, 'ravi', { price: 100 })).status, 409, 'locked while it waits');

  for (const as of ['ravi', 'asha']) assert.equal((await post(`/courses/${id}/review`, as, { decision: 'APPROVED' })).status, 403);
  assert.equal((await get('/courses/approvals', 'ravi')).status, 403);
  assert.deepEqual(await listed('/courses/approvals', 'boss'), [id]);

  assert.equal((await post(`/courses/${id}/review`, 'boss', { decision: 'REJECTED' })).status, 400, 'needs a reason');
  assert.equal((await post(`/courses/${id}/review`, 'boss', { decision: 'REJECTED', note: 'Add more' })).status, 200);
  await hidden();
  const mine = (await get('/courses/mine', 'ravi')).data.find((c) => c.id === id);
  assert.deepEqual([mine.state, mine.reviewNote, mine.live], ['REJECTED', 'Add more', false]);

  await post(`/courses/${id}/submit`, 'ravi');
  assert.equal((await post(`/courses/${id}/review`, 'boss', { decision: 'APPROVED' })).status, 200);
  assert.equal((await post(`/courses/${id}/review`, 'boss', { decision: 'REJECTED', note: 'x' })).status, 409);
  const live = (await get(`/courses/${id}`)).data;
  assert.deepEqual([live.instructor.name, live.instructor.title, live.instructor.bio], ['Name of ravi', 'Maths teacher', 'b'.repeat(50)]);
  assert.equal(live.approvalStatus, undefined);
  assert.ok((await get('/notifications', 'ravi')).data.some((n) => n.title === 'Your course is approved'));
});

test('a teacher changes only their own courses, and a live course keeps its old version until approval', async () => {
  assert.equal((await call('PUT', '/courses/sita1', 'ravi', { price: 100 })).status, 403);
  assert.equal((await call('PUT', '/courses/sita1/lectures', 'ravi', { lectures: [] })).status, 403);

  const edit = { title: 'New title', price: 200000, isPublished: false, instructorId: 'ravi', approvalStatus: 'DRAFT' };
  assert.equal((await call('PUT', '/courses/sita1', 'sita', edit)).status, 200);
  await call('PUT', '/courses/sita1/lectures', 'sita', { lectures: [{ id: 'sita1-v', ...lecture }, { ...lecture, title: 'Second' }] });
  const seen = (await get('/courses/sita1')).data;
  assert.deepEqual([seen.title, seen.price, seen.videos.length, seen.revision], ['sita1', 100000, 1, undefined]);

  await post('/courses/sita1/submit', 'sita');
  const [waiting] = (await get('/courses/approvals', 'boss')).data;
  assert.deepEqual([waiting.title, waiting.current.title, waiting.current.price], ['New title', 'sita1', 100000]);
  await post('/courses/sita1/review', 'boss', { decision: 'APPROVED' });
  const after = (await get('/courses/sita1')).data;
  assert.deepEqual([after.title, after.price, after.videos.length, after.instructor.name], ['New title', 200000, 2, 'Name of sita']);
});

test('a student sees only the course they bought, and only after approval', async () => {
  const paid = await pay('asha', 'ravi1');
  assert.equal(paid.data.amount, 100000);
  assert.equal(await canWatch('asha', 'ravi1'), false);
  assert.equal((await get('/enrollments/status?courseId=ravi1', 'asha')).status, 'PENDING');
  for (const as of ['asha', 'ravi']) {
    assert.equal((await call('PATCH', `/enrollments/${paid.data.id}/status`, as, { status: 'APPROVED' })).status, 403);
  }
  await decide(paid.data, 'APPROVED');
  assert.deepEqual([await canWatch('asha', 'ravi1'), await canWatch('asha', 'sita1')], [true, false]);
  await buy('asha', 'sita1');
  assert.equal(await canWatch('asha', 'sita1'), true);
  assert.equal(await canWatch('bala', 'ravi1'), false);
});

test('the full course opens every live course, now and later', async () => {
  assert.equal((await post('/courses', 'boss', { title: 'Second full', price: 100, courseType: 'FULL' })).status, 409);
  await buy('bala', 'full');
  assert.deepEqual([await canWatch('bala', 'ravi1'), await canWatch('bala', 'sita1')], [true, true]);
  assert.equal((await get('/enrollments/status?courseId=ravi1', 'bala')).status, 'APPROVED');
  assert.equal((await pay('bala', 'ravi1')).status, 409);

  const later = await post('/courses', 'boss', { title: 'Later', price: 100, instructorId: 'sita' });
  await call('PUT', `/courses/${later.data.id}/lectures`, 'boss', { lectures: [lecture] });
  assert.equal(await canWatch('bala', later.data.id), true);
  assert.ok((await get('/courses/full')).data.includes.some((c) => c.id === later.data.id));

  await call('PUT', `/courses/${later.data.id}`, 'boss', { isPublished: false });
  assert.equal((await get(`/courses/${later.data.id}`, 'bala')).status, 404);
});

test('tests, notes and videos of a course reach only its students', async () => {
  const material = {
    'mock-tests': { title: 'T', subject: 'S', questions: [{ question: 'Q', options: ['a', 'b'], correctAnswer: 1 }] },
    notes: { title: 'N', subject: 'S', fileUrl: 'https://example.com/n.pdf' },
    'teacher/videos': { title: 'V', youtubeUrl: LINK },
  };
  for (const [path, body] of Object.entries(material)) {
    assert.equal((await post(`/${path}`, 'sita', { ...body, courseId: 'ravi1' })).status, 400, `${path}: not her course`);
    const linked = await post(`/${path}`, 'ravi', { ...body, id: `${path}-linked`, courseId: 'ravi1' });
    const free = await post(`/${path}`, 'ravi', { ...body, id: `${path}-free` });
    assert.deepEqual([linked.status, free.status], [201, 201], path);
    for (const [as, sees] of [['asha', true], ['bala', true], ['chand', false], [undefined, false]]) {
      const ids = await listed(`/${path}`, as);
      assert.deepEqual([ids.includes(linked.data.id), ids.includes(free.data.id)], [sees, true], `${path} as ${as}`);
    }
    if (path !== 'mock-tests') continue;
    const url = `/mock-tests/${linked.data.id}`;
    assert.equal((await get(url, 'chand')).status, 403);
    assert.equal((await post(`${url}/start`, 'chand')).status, 403);
    assert.equal((await post(`${url}/start`, 'asha')).status, 200);
    for (const other of [url, `${url}/participants`]) assert.equal((await get(other, 'sita')).status, 403);
    assert.equal((await call('PATCH', `${url}/release-results`, 'sita', { released: true })).status, 403);
    assert.ok(!(await listed('/mock-tests', 'sita')).includes(linked.data.id));
  }
  const note = db.data.notes.find((n) => n.courseId);
  assert.equal((await call('DELETE', `/notes/${note.id}`, 'sita')).status, 403);
  assert.equal((await call('DELETE', `/notes/${note.id}`, 'ravi')).status, 200);
});

test('a teacher sees the students of their own courses, without payment details', async () => {
  const list = (await get('/enrollments', 'ravi')).data;
  assert.deepEqual(list.map((e) => [e.userId, e.courseId]), [['asha', 'ravi1']]);
  for (const field of ['utrNumber', 'studentPhone', 'amount', 'screenshotUrl']) assert.equal(list[0][field], undefined);
});

test('the server decides the coupon discount', async () => {
  const make = (body, as = 'boss') => post('/coupons', as, { type: 'PERCENT', value: 50, ...body });
  assert.equal((await make({ code: 'HACK' }, 'ravi')).status, 403);
  assert.equal((await get('/coupons', 'asha')).status, 403);
  assert.equal((await make({ code: 'BIG', value: 101 })).status, 400);
  assert.equal((await make({ code: 'half', courseIds: ['ravi1'], maxUses: 1 })).status, 201);
  assert.equal((await make({ code: 'HALF' })).status, 409);
  await make({ code: 'OLD', expiresOn: '2020-01-01' });
  await make({ code: 'FREE', value: 100 });

  const check = (as, courseId, code) => post('/coupons/check', as, { courseId, code });
  assert.equal((await check(undefined, 'ravi1', 'HALF')).status, 401);
  assert.equal((await check('chand', 'ravi1', ' half ')).data.amount, 50000);
  for (const [courseId, code] of [['sita1', 'HALF'], ['ravi1', 'OLD'], ['ravi1', 'NOPE']]) {
    assert.equal((await check('chand', courseId, code)).status, 400);
    assert.equal((await pay('chand', courseId, { couponCode: code })).status, 400);
  }

  const paid = await pay('chand', 'ravi1', { couponCode: 'HALF', amount: 1, discount: 99999 });
  assert.deepEqual([paid.data.listPrice, paid.data.discount, paid.data.amount], [100000, 50000, 50000]);
  assert.equal((await check('dev', 'ravi1', 'HALF')).status, 400, 'used up');
  await decide(paid.data, 'REJECTED', 'No money received');
  assert.equal((await check('dev', 'ravi1', 'HALF')).status, 200, 'a rejected payment frees the use');

  const free = await pay('dev', 'ravi1', { couponCode: 'FREE', utrNumber: '' });
  assert.deepEqual([free.status, free.data.amount, free.data.status], [201, 0, 'PENDING']);
  assert.equal(await canWatch('dev', 'ravi1'), false, 'still needs the admin');

  const coupon = db.getCouponByCode('FREE');
  await call('PATCH', `/coupons/${coupon.id}`, 'boss', { active: false });
  assert.equal((await check('esha', 'ravi1', 'FREE')).status, 400);
});

test('a UTR pays for one order, and a rejected student may send it again', async () => {
  for (const utrNumber of ['', '12345', '12345678901a']) assert.equal((await pay('esha', 'ravi1', { utrNumber })).status, 400);
  const first = await pay('esha', 'ravi1', { utrNumber: '9999 8888 7777' });
  assert.equal(first.data.utrNumber, '999988887777');
  assert.equal((await pay('fara', 'ravi1', { utrNumber: '999988887777' })).status, 409);
  await decide(first.data, 'REJECTED', 'Not received');
  const status = await get('/enrollments/status?courseId=ravi1', 'esha');
  assert.deepEqual([status.status, status.enrollment.notes], ['REJECTED', 'Not received']);

  const second = await pay('fara', 'ravi1', { utrNumber: '999988887777' });
  assert.equal(second.status, 201);
  assert.equal((await decide(first.data, 'APPROVED')).status, 409, 'someone else has used it since');
});

test('a payment decision is told only to that student', async () => {
  const about = async (as) => (await get('/notifications?role=admin&userId=esha', as)).data.filter((n) => n.title === 'Payment not approved');
  assert.match((await about('esha'))[0].message, /Not received/);
  for (const as of ['fara', 'ravi', 'boss', undefined]) assert.equal((await about(as)).some((n) => n.userId === 'esha'), false);
  const [mine] = await about('esha');
  assert.equal((await call('PATCH', `/notifications/${mine.id}/read`, 'fara')).status, 404);
  assert.equal((await call('PATCH', `/notifications/${mine.id}/read`, 'esha')).status, 200);
});

test('only an admin makes a teacher\'s login, and the teacher then sets their own password', async () => {
  const body = { name: 'Neha Maam', email: 'Neha@Example.com', password: 'first-pass-1' };
  for (const [as, status] of [[undefined, 401], ['asha', 403], ['ravi', 403]]) assert.equal((await post('/auth/users', as, body)).status, status);
  assert.equal((await post('/auth/users', 'boss', { ...body, email: 'neha' })).status, 400);
  assert.equal((await post('/auth/users', 'boss', { ...body, password: 'short' })).status, 400);
  const made = await post('/auth/users', 'boss', body);
  assert.deepEqual([made.status, made.data.role, made.data.mustChangePassword, made.data.passwordHash], [201, 'teacher', true, undefined]);
  assert.equal((await post('/auth/users', 'boss', body)).status, 409);

  const login = (password) => post('/auth/login', undefined, { email: 'neha@example.com', password });
  tokens.neha = (await login('first-pass-1')).token;
  await call('PUT', `/auth/users/${made.data.id}/profile`, 'neha', { mustChangePassword: false, role: 'admin' });
  assert.deepEqual([db.getUserById(made.data.id).mustChangePassword, db.getUserById(made.data.id).role], [true, 'teacher']);
  assert.equal((await post('/auth/change-password', 'neha', { currentPassword: 'wrong-pass', newPassword: 'my-own-pass-1' })).status, 401);
  assert.equal((await post('/auth/change-password', 'neha', { currentPassword: 'first-pass-1', newPassword: 'my-own-pass-1' })).status, 200);
  assert.equal((await login('first-pass-1')).status, 401);
  assert.equal((await login('my-own-pass-1')).data.mustChangePassword, false);
});

test('lectures of one chapter stay together', async () => {
  const send = (names) => call('PUT', '/courses/ravi1/lectures', 'boss', {
    lectures: names.map((chapter, i) => ({ id: i ? undefined : 'ravi1-v', ...lecture, title: `L${i}`, chapter })),
  });
  const saved = (await send(['One', 'Two', ' One ', ''])).data;
  assert.deepEqual(saved.map((l) => [l.title, l.chapter]), [['L0', 'One'], ['L2', 'One'], ['L1', 'Two'], ['L3', undefined]]);
  assert.equal(saved[0].id, 'ravi1-v');
  assert.equal((await send(['x'.repeat(101)])).status, 400);
});

test('a preview shows the latest edits to the course\'s own teacher, as a visitor would see them', async () => {
  assert.equal((await call('PUT', '/courses/ravi1', 'boss', { thumbnailUrl: PHOTO })).status, 200);
  for (const thumbnailUrl of ['javascript:alert(1)', 'data:image/svg+xml;base64,AAAA', `data:image/png;base64,${'A'.repeat(700000)}`]) {
    assert.equal((await call('PUT', '/courses/ravi1', 'ravi', { thumbnailUrl })).status, 400);
  }
  const newPhoto = 'data:image/webp;base64,AAAA';
  await call('PUT', '/courses/ravi1', 'ravi', { title: 'Next title', thumbnailUrl: newPhoto });

  const preview = (await get('/courses/ravi1/preview', 'ravi')).data;
  assert.deepEqual([preview.title, preview.thumbnailUrl, preview.revision], ['Next title', newPhoto, undefined]);
  assert.ok(preview.videos.every((v) => !v.youtubeUrl));
  for (const [as, status] of [[undefined, 401], ['asha', 403], ['sita', 404]]) assert.equal((await get('/courses/ravi1/preview', as)).status, status);

  const live = (await get('/courses/ravi1')).data;
  assert.equal(live.title, 'ravi1');
  assert.match(live.thumbnailUrl, /^\/api\/courses\/ravi1\/photo\?v=/);
  const photo = await fetch(`${base}/courses/ravi1/photo`);
  assert.deepEqual([photo.status, photo.headers.get('content-type')], [200, 'image/png']);
  assert.equal((await get('/courses/sita1/photo')).status, 404);
});

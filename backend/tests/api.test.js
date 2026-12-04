process.env.NODE_ENV = 'test';
process.env.BCRYPT_ROUNDS = '4';
process.env.UPLOAD_DIR = require('path').join(require('os').tmpdir(), 'uni-test-uploads');
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const mails = [];
require('../src/services/mailer').sendMail = (to, subject, text) => { mails.push({ to, subject, text }); return Promise.resolve(); };
const mongoose = require('mongoose');
const config = require('../src/config/env');
const app = require('../src/app');

let base; let server;
const api = async (method, url, { token, body, form } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form; else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + url, { method, headers, body: payload });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, body: ct.includes('json') ? await r.json() : await r.arrayBuffer() };
};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const upload = (buf = PNG, type = 'image/png', name = 'receipt.png') => { const f = new FormData(); f.append('file', new Blob([buf], { type }), name); return f; };

test.before(async () => {
  execFileSync('node', [path.join(__dirname, '../scripts/seed.js'), '--reset'], { env: { ...process.env }, stdio: 'ignore' });
  await mongoose.connect(config.mongoUri);
  server = app.listen(0); base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => { server.close(); await mongoose.disconnect(); });

let student; let staff;

test('separate login endpoints per role', async () => {
  const s = await api('POST', '/api/auth/student/login', { body: { identifier: 'P1234567', secret: '1234' } });
  assert.equal(s.status, 200); student = s.body.token;
  assert.equal(s.body.user.role, 'STUDENT'); assert.equal(s.body.user.studentId, '2026001');
  assert.ok(!JSON.stringify(s.body).includes('passwordHash'));
  const f = await api('POST', '/api/auth/staff/login', { body: { identifier: 'staff', secret: '1234' } });
  assert.equal(f.status, 200); staff = f.body.token;
  // a student cannot sign in via the staff route, and staff cannot via the student route
  assert.equal((await api('POST', '/api/auth/staff/login', { body: { identifier: 'student1', secret: '1234' } })).status, 401);
  assert.equal((await api('POST', '/api/auth/student/login', { body: { identifier: 'staff', secret: '1234' } })).status, 401);
  // student ID and username also work as identifiers
  assert.equal((await api('POST', '/api/auth/student/login', { body: { identifier: 'student3', secret: '1234' } })).status, 200);
});

test('student 2 (missing from users.json) can sign in after seeding', async () => {
  assert.equal((await api('POST', '/api/auth/student/login', { body: { identifier: 'A7654321', secret: '1234' } })).status, 200);
});

test('role enforcement on endpoints', async () => {
  assert.equal((await api('GET', '/api/student/services')).status, 401);
  assert.equal((await api('GET', '/api/student/services', { token: staff })).status, 403);
  assert.equal((await api('GET', '/api/staff/students', { token: student })).status, 403);
  assert.equal((await api('GET', '/api/staff/students', { token: 'garbage' })).status, 401);
  assert.equal((await api('GET', '/api/staff/students', { token: staff })).status, 200);
});

test('errors do not leak details', async () => {
  const r = await api('POST', '/api/auth/student/login', { body: { identifier: 'nobody', secret: 'x' } });
  assert.equal(r.status, 401); assert.equal(r.body.error.message, 'Invalid credentials.');
  const w = await api('POST', '/api/auth/student/login', { body: { identifier: 'P1234567', secret: 'wrong' } });
  assert.deepEqual(w.body, r.body);
  assert.equal((await api('POST', '/api/auth/student/login', { body: { identifier: 'a' } })).status, 400);
});

test('student services, upload rules and ownership', async () => {
  const list = await api('GET', '/api/student/services', { token: student });
  assert.equal(list.status, 200);
  const additional = list.body.services.find((r) => r.key === 'additional');
  assert.equal(additional.amount, 50);
  assert.equal(list.body.services.find((r) => r.key === 'enrollment').amount, 1500);

  assert.equal((await api('POST', '/api/student/services/book/document', { token: student, form: upload(Buffer.from('MZ not an image'), 'image/png') })).status, 400);
  assert.equal((await api('POST', '/api/student/services/book/document', { token: student, form: upload(PNG, 'text/html', 'x.html') })).status, 400);
  const up = await api('POST', '/api/student/services/book/document', { token: student, form: upload() });
  assert.equal(up.status, 201); assert.equal(up.body.service.status, 'pending');
  assert.equal((await api('POST', '/api/student/services/book/document', { token: student, form: upload() })).status, 409); // locked
  const dl = await api('GET', '/api/student/services/book/document', { token: student });
  assert.equal(dl.status, 200);
  // another student's fee is not reachable
  const other = (await api('POST', '/api/auth/student/login', { body: { identifier: 'student3', secret: '1234' } })).body.token;
  assert.equal((await api('POST', `/api/student/services/additional/document?feeId=${additional.feeId}`, { token: other, form: upload() })).status, 404);
});

test('staff review: approve / reject and notifications', async () => {
  const docs = await api('GET', '/api/staff/documents', { token: staff });
  const mine = docs.body.documents.find((d) => d.studentId === '2026001' && d.key === 'book');
  assert.ok(mine);
  assert.equal((await api('GET', `/api/staff/documents/${mine.ref}/file`, { token: staff })).status, 200);
  assert.equal((await api('POST', `/api/staff/documents/${mine.ref}/reject`, { token: staff, body: {} })).status, 400); // reason required
  assert.equal((await api('POST', `/api/staff/documents/${mine.ref}/reject`, { token: staff, body: { reason: 'Blurry' } })).status, 200);
  assert.equal((await api('POST', `/api/staff/documents/${mine.ref}/approve`, { token: staff })).status, 409); // no longer pending
  const svc = await api('GET', '/api/student/services/book', { token: student });
  assert.equal(svc.body.service.status, 'rejected'); assert.equal(svc.body.service.reason, 'Blurry');
  assert.equal((await api('POST', '/api/student/services/book/document', { token: student, form: upload() })).status, 201); // re-upload allowed
  assert.equal((await api('POST', `/api/staff/documents/${mine.ref}/approve`, { token: staff })).status, 200);
  const n = await api('GET', '/api/student/notifications', { token: student });
  assert.ok(n.body.notifications.some((x) => /approved/.test(x.subject)));
  assert.ok(n.body.unread > 0);
  assert.equal((await api('POST', '/api/student/notifications/read-all', { token: student })).body.unread, 0);
  assert.ok(mails.some((m) => m.to === 'ahmed@example.com' && /approved/.test(m.subject)));
});

test('staff creates a student; first login with date of birth; password change', async () => {
  const c = await api('POST', '/api/staff/students', { token: staff, body: { fullName: 'New Student', email: 'new@example.com', passportNumber: 'z 998877', dob: '2004-03-09', nationality: 'Kenya', program: 'Pharmacy' } });
  assert.equal(c.status, 201); assert.deepEqual(c.body.firstLogin, { identifier: 'Z998877', passcode: '20040309' });
  assert.equal((await api('POST', '/api/staff/students', { token: staff, body: { fullName: 'Dup', email: 'd@example.com', passportNumber: 'Z998877', dob: '2004-03-09' } })).status, 409);
  const l = await api('POST', '/api/auth/student/login', { body: { identifier: 'z998877', secret: '2004-03-09' } });
  assert.equal(l.status, 200); assert.equal(l.body.user.mustSetPassword, true);
  assert.equal((await api('PUT', '/api/auth/password', { token: l.body.token, body: { currentPassword: '20040309', newPassword: 'short' } })).status, 400);
  const ch = await api('PUT', '/api/auth/password', { token: l.body.token, body: { currentPassword: '20040309', newPassword: 'NewPassw0rd!' } });
  assert.equal(ch.status, 200);
  assert.equal((await api('GET', '/api/student/me', { token: l.body.token })).status, 401); // old token revoked
  assert.equal((await api('POST', '/api/auth/student/login', { body: { identifier: 'Z998877', secret: '20040309' } })).status, 401);
  assert.equal((await api('POST', '/api/auth/student/login', { body: { identifier: 'Z998877', secret: 'NewPassw0rd!' } })).status, 200);
});

test('fees, meetings, announcements, reports', async () => {
  const fee = await api('POST', '/api/staff/students/2026003/fees', { token: staff, body: { title: 'Lab deposit', amount: 80 } });
  assert.equal(fee.status, 201);
  assert.equal((await api('POST', '/api/staff/students/2026003/fees', { token: staff, body: { name: 'x', amount: -1 } })).status, 400);
  const m = await api('POST', '/api/staff/meetings', { token: staff, body: { audience: 'student', studentId: '2026003', date: '2027-01-10', time: '11:00', place: 'Room 12' } });
  assert.equal(m.status, 201);
  assert.equal((await api('POST', '/api/staff/meetings', { token: staff, body: { audience: 'student', date: '2027-01-10', time: '11:00', place: 'x' } })).status, 400);
  const a = await api('POST', '/api/staff/notifications', { token: staff, body: { audience: 'all', subject: 'Hello', body: 'World' } });
  assert.equal(a.status, 201); assert.equal(a.body.announcement.count, 13);
  assert.ok(mails.some((x) => x.to === 'fatima@example.com' && /Meeting/.test(x.subject)));
  const rep = await api('GET', '/api/staff/reports/fees', { token: staff });
  assert.equal(rep.body.rows.length, 13);
  assert.equal(rep.body.totals.total, rep.body.totals.paid + rep.body.totals.unpaid);
  assert.equal((await api('GET', '/api/staff/overview', { token: staff })).status, 200);
  const s3 = await api('GET', '/api/staff/students?q=fatima&filter=all', { token: staff });
  assert.equal(s3.body.count, 1);
});

test('print paper logs the request', async () => {
  const p = await api('POST', '/api/student/services/enrollment/paper', { token: student });
  assert.equal(p.status, 201); assert.match(p.body.referenceNo, /^PR-/);
  assert.match(p.body.template.html, /Ahmed Hassan Ali/);
  assert.equal((await api('POST', '/api/student/services/nope/paper', { token: student })).status, 404);
});

test('forgot / reset password flow is single-use and non-enumerating', async () => {
  const miss = await api('POST', '/api/auth/student/forgot-password', { body: { identifier: 'P1234567', email: 'wrong@example.com' } });
  const hit = await api('POST', '/api/auth/student/forgot-password', { body: { identifier: 'P1234567', email: 'ahmed@example.com' } });
  assert.deepEqual(miss.body, hit.body);
  const mail = mails.filter((m) => /Password reset/.test(m.subject)).pop();
  assert.equal(mail.to, 'ahmed@example.com');
  const token = /token=([a-f0-9]+)/.exec(mail.text)[1];
  assert.equal((await api('GET', `/api/auth/reset-password/${token}`)).body.role, 'student');
  assert.equal((await api('POST', '/api/auth/reset-password', { body: { token, newPassword: 'abc' } })).status, 400);
  assert.equal((await api('POST', '/api/auth/reset-password', { body: { token, newPassword: 'Brand-new-pass1' } })).status, 200);
  assert.equal((await api('POST', '/api/auth/reset-password', { body: { token, newPassword: 'Another-pass22' } })).status, 400);
  assert.equal((await api('POST', '/api/auth/student/login', { body: { identifier: 'P1234567', secret: 'Brand-new-pass1' } })).status, 200);
  // a student's email cannot be used on the staff reset route
  await api('POST', '/api/auth/staff/forgot-password', { body: { identifier: 'student1', email: 'ahmed@example.com' } });
  assert.equal(mails.filter((m) => /Password reset/.test(m.subject)).length, 1);
});

test('lockout after repeated failures', async () => {
  for (let i = 0; i < 5; i += 1) await api('POST', '/api/auth/staff/login', { body: { identifier: 'staff', secret: 'bad' } });
  const r = await api('POST', '/api/auth/staff/login', { body: { identifier: 'staff', secret: '1234' } });
  assert.equal(r.status, 429); assert.equal(r.body.error.code, 'ACCOUNT_LOCKED');
});

test('contact form and 404', async () => {
  assert.equal((await api('POST', '/api/contact', { body: { name: 'A', email: 'a@b.co', subject: 's', message: 'm' } })).status, 201);
  assert.equal((await api('GET', '/api/nothing')).status, 404);
});

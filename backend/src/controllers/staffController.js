const fs = require('fs');
const bcrypt = require('bcryptjs');
const config = require('../config/env');
const { User, Student, Fee, Notification, Meeting, Announcement } = require('../models');
const { rowsFor, progressOf, totalsOf, LABELS, BASE_KEYS } = require('../services/serviceRows');
const { notifyStudent, notifyMany } = require('../services/notify');
const { filePath } = require('../middleware/upload');
const { profile } = require('./studentController');
const { bad, notFound, conflict, wrap } = require('../utils/errors');
const { digits, normPassport, escapeRegex } = require('../utils/helpers');

const allFees = async () => {
  const map = new Map();
  (await Fee.find().sort({ createdAt: 1 })).forEach((f) => {
    if (!map.has(f.studentId)) map.set(f.studentId, []);
    map.get(f.studentId).push(f);
  });
  return map;
};

const summary = (s, fees) => {
  const rows = rowsFor(s, fees);
  const pendingCount = rows.filter((r) => r.status === 'pending').length;
  return { ...profile(s), progress: progressOf(rows), pendingCount, fees: totalsOf(rows) };
};

/* ---------- overview ---------- */
const overview = wrap(async (_req, res) => {
  const [students, feeMap] = await Promise.all([Student.find(), allFees()]);
  let done = 0; let items = 0; let paid = 0; let unpaid = 0; let pending = 0;
  students.forEach((s) => {
    const rows = rowsFor(s, feeMap.get(s.id) || []);
    const p = progressOf(rows); const t = totalsOf(rows);
    done += p.done; items += p.total; paid += t.paid; unpaid += t.unpaid;
    pending += rows.filter((r) => r.status === 'pending').length;
  });
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = await Meeting.find({ date: { $gte: today } }).sort({ date: 1, time: 1 }).limit(5);
  res.json({
    students: students.length, pendingDocuments: pending, completedItems: done, totalItems: items, paid, unpaid,
    upcomingMeetings: upcoming.map(meetingOut),
  });
});

/* ---------- students ---------- */
const listStudents = wrap(async (req, res) => {
  const { q, filter } = req.query;
  const query = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    query.$or = ['fullName', 'id', 'passportNumber', 'email', 'nationality', 'program', 'faculty'].map((f) => ({ [f]: rx }));
  }
  const [students, feeMap] = await Promise.all([Student.find(query).sort({ id: 1 }), allFees()]);
  let list = students.map((s) => summary(s, feeMap.get(s.id) || []));
  if (filter === 'pending') list = list.filter((s) => s.pendingCount > 0);
  else if (filter === 'incomplete') list = list.filter((s) => s.progress.done < s.progress.total);
  else if (filter === 'done') list = list.filter((s) => s.progress.done === s.progress.total);
  res.json({ count: list.length, students: list });
});

const getStudent = wrap(async (req, res) => {
  const s = await Student.findOne({ id: req.params.id });
  if (!s) throw notFound('Student not found.');
  const fees = await Fee.find({ studentId: s.id }).sort({ createdAt: 1 });
  const rows = rowsFor(s, fees);
  res.json({ student: { ...profile(s), baseFees: s.fees }, services: rows, progress: progressOf(rows), fees: totalsOf(rows) });
});

async function nextStudentId() {
  const year = String(new Date().getFullYear());
  const last = await Student.find({ id: new RegExp(`^${year}\\d+$`) }).select('id').lean();
  const max = last.reduce((m, s) => Math.max(m, parseInt(s.id.slice(4), 10) || 0), 0);
  return `${year}${String(max + 1).padStart(3, '0')}`;
}

async function createStudentRecord(d) {
  const passport = normPassport(d.passportNumber);
  const id = d.id || (await nextStudentId());
  const username = (d.username || id).toLowerCase();
  const dup = await Student.findOne({ $or: [{ id }, { username }, { passportNumber: passport }] }).select('id username passportNumber');
  if (dup) {
    const field = dup.id === id ? 'student ID' : dup.username === username ? 'username' : 'passport number';
    throw conflict(`A student with this ${field} already exists.`, 'DUPLICATE_STUDENT');
  }
  if (await User.findOne({ username }).select('_id')) throw conflict('This username is already in use.', 'DUPLICATE_STUDENT');

  const student = await Student.create({
    id, username, fullName: d.fullName, email: d.email, phone: d.phone || '', nationality: d.nationality || '',
    passportNumber: passport, dob: d.dob, program: d.program || '', faculty: d.faculty || '',
    fees: { ...config.defaultFees, ...(d.fees || {}) },
    services: Object.fromEntries(BASE_KEYS.map((k) => [k, { status: 'notstarted', doc: null, reason: '', updatedAt: null }])),
  });
  await User.create({
    username, fullName: d.fullName, email: d.email, role: 'STUDENT',
    passwordHash: d.password ? await bcrypt.hash(d.password, config.bcryptRounds) : null,
  });
  await notifyStudent(student, 'Your student account is ready',
    'Welcome to the Uni System for International Students. Please upload your required documents. ' +
    (d.password ? 'Sign in with your ID/passport number and the password given to you.' : 'Sign in with your ID/passport number and your date of birth (YYYYMMDD) for the first login.'));
  return { student, firstLogin: d.password ? null : { identifier: passport, passcode: digits(d.dob) } };
}

const createStudent = wrap(async (req, res) => {
  const { student, firstLogin } = await createStudentRecord(req.body);
  res.status(201).json({ student: profile(student), baseFees: student.fees, ...(firstLogin ? { firstLogin } : {}) });
});

const importStudents = wrap(async (req, res) => {
  const created = []; const skipped = [];
  for (const [i, row] of req.body.students.entries()) {
    try {
      const { student } = await createStudentRecord(row);
      created.push(student.id);
    } catch (e) {
      skipped.push({ row: i + 1, reason: e.expose ? e.message : 'Could not be imported.' });
    }
  }
  res.status(created.length ? 201 : 200).json({ created: created.length, ids: created, skipped });
});

const updateStudent = wrap(async (req, res) => {
  const s = await Student.findOne({ id: req.params.id });
  if (!s) throw notFound('Student not found.');
  const d = req.body;
  if (d.passportNumber) {
    const p = normPassport(d.passportNumber);
    if (p !== s.passportNumber && (await Student.findOne({ passportNumber: p }).select('_id'))) throw conflict('A student with this passport number already exists.', 'DUPLICATE_STUDENT');
    s.passportNumber = p;
  }
  ['fullName', 'email', 'phone', 'nationality', 'dob', 'program', 'faculty'].forEach((k) => { if (d[k] !== undefined) s[k] = d[k]; });
  if (d.fees) Object.assign(s.fees, d.fees);
  await s.save();
  // Keep the sign-in account in step with the student record.
  const u = await User.findOne({ username: s.username, role: 'STUDENT' }).select('+passwordHash');
  if (u) {
    u.fullName = s.fullName; u.email = s.email;
    if (d.password) { u.passwordHash = await bcrypt.hash(d.password, config.bcryptRounds); u.passwordChangedAt = new Date(); }
    await u.save();
  }
  res.json({ student: profile(s), baseFees: s.fees });
});

/* ---------- additional fees (FR11) ---------- */
const addFee = wrap(async (req, res) => {
  const s = await Student.findOne({ id: req.params.id });
  if (!s) throw notFound('Student not found.');
  const { name, amount, due } = req.body;
  const fee = await Fee.create({ studentId: s.id, name, amount, due: due || '' });
  await notifyStudent(s, `New fee added: ${name}`, `Amount: ${amount} USD. Please sign in to view and pay it.`);
  res.status(201).json({ fee: { id: String(fee._id), studentId: s.id, name: fee.name, amount: fee.amount, due: fee.due, status: 'not_started', createdAt: fee.createdAt } });
});

/* ---------- document review (FR12) ---------- */
// ref: "svc-<studentId>-<key>" for a base service, "fee-<feeId>" for an additional fee.
async function resolveRef(ref) {
  let m = /^svc-(.+)-(medical|enrollment|book|residency)$/.exec(ref);
  if (m) {
    const s = await Student.findOne({ id: m[1] }).select('+services.medical.doc.storedName +services.enrollment.doc.storedName +services.book.doc.storedName +services.residency.doc.storedName');
    if (!s) throw notFound('Document not found.');
    const rec = s.services[m[2]];
    return { student: s, rec, key: m[2], label: LABELS[m[2]], save: () => s.save() };
  }
  m = /^fee-([a-f0-9]{24})$/.exec(ref);
  if (m) {
    const fee = await Fee.findById(m[1]).select('+doc.storedName');
    const s = fee && (await Student.findOne({ id: fee.studentId }));
    if (!s) throw notFound('Document not found.');
    return { student: s, rec: fee, key: 'additional', label: fee.name, save: () => fee.save() };
  }
  throw notFound('Document not found.');
}

const docItem = (student, rec, key, label, ref, amount) => ({
  ref, studentId: student.id, studentName: student.fullName, key, label, amount,
  fileName: rec.doc.name, type: rec.doc.type, size: rec.doc.size, date: rec.doc.uploadedAt,
  status: rec.status === 'approved' ? 'completed' : rec.status, reason: rec.reason || '',
});

const listDocuments = wrap(async (req, res) => {
  const wantAll = req.query.status === 'all';
  const [students, fees] = await Promise.all([Student.find(), Fee.find()]);
  const byId = new Map(students.map((s) => [s.id, s]));
  const items = [];
  students.forEach((s) => BASE_KEYS.forEach((k) => {
    const rec = s.services[k];
    if (rec.doc && rec.doc.name && (wantAll || rec.status === 'pending')) items.push(docItem(s, rec, k, LABELS[k], `svc-${s.id}-${k}`, k === 'medical' ? 0 : s.fees[k]));
  }));
  fees.forEach((f) => {
    const s = byId.get(f.studentId);
    if (s && f.doc && f.doc.name && (wantAll || f.status === 'pending')) items.push(docItem(s, f, 'additional', f.name, `fee-${f._id}`, f.amount));
  });
  items.sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || new Date(a.date) - new Date(b.date));
  res.json({ count: items.length, documents: items });
});

const downloadDocument = wrap(async (req, res) => {
  const { rec } = await resolveRef(req.params.ref);
  const stored = rec.doc && rec.doc.storedName;
  if (!stored || !fs.existsSync(filePath(stored))) throw notFound('File not available.');
  res.type(rec.doc.type);
  res.set('Content-Disposition', `inline; filename="${encodeURIComponent(rec.doc.name)}"`);
  res.sendFile(filePath(stored));
});

const decide = (approve) => wrap(async (req, res) => {
  const { student, rec, label, save } = await resolveRef(req.params.ref);
  if (rec.status !== 'pending') throw conflict('Only documents pending review can be approved or rejected.', 'NOT_PENDING');
  rec.status = approve ? 'approved' : 'rejected';
  rec.reason = approve ? '' : req.body.reason;
  rec.updatedAt = new Date();
  await save();
  await notifyStudent(student,
    approve ? `Your document for "${label}" was approved.` : `Your document for "${label}" was rejected.`,
    approve ? '' : `Reason: ${req.body.reason}`);
  res.json({ ref: req.params.ref, status: approve ? 'completed' : 'rejected' });
});

/* ---------- meetings (FR13, FR14) ---------- */
const meetingOut = (m) => ({
  id: String(m._id), studentId: m.studentId, audience: m.audience, recipients: m.recipients,
  date: m.date, time: m.time, place: m.place, note: m.note, createdAt: m.createdAt,
});

async function audienceStudents(audience, studentId) {
  if (audience === 'student') {
    const s = await Student.findOne({ id: studentId });
    if (!s) throw notFound('Student not found.');
    return [s];
  }
  if (audience === 'all') return Student.find();
  return Student.find({ faculty: audience.slice(8) });
}

const listMeetings = wrap(async (_req, res) => {
  const list = await Meeting.find().sort({ date: -1, time: -1 });
  const ids = [...new Set(list.map((m) => m.studentId).filter(Boolean))];
  const names = new Map((await Student.find({ id: { $in: ids } }).select('id fullName email')).map((s) => [s.id, s]));
  res.json({ meetings: list.map((m) => ({ ...meetingOut(m), studentName: names.get(m.studentId)?.fullName || null, studentEmail: names.get(m.studentId)?.email || null })) });
});

const createMeeting = wrap(async (req, res) => {
  const { audience, studentId, date, time, place, note } = req.body;
  const list = await audienceStudents(audience, studentId);
  if (!list.length) throw bad('No students match this audience.', 'NO_RECIPIENTS');
  const meeting = await Meeting.create({
    studentId: audience === 'student' ? studentId : null, audience, recipients: list.length, date, time, place, note: note || '', createdBy: req.user.username,
  });
  await notifyMany(list, 'Meeting scheduled with Student Affairs', `${date} at ${time} — ${place}${note ? `. ${note}` : ''}`);
  res.status(201).json({ meeting: meetingOut(meeting) });
});

/* ---------- announcements / notifications ---------- */
const listNotifications = wrap(async (_req, res) => {
  const [announcements, log] = await Promise.all([
    Announcement.find().sort({ createdAt: -1 }).limit(100),
    Notification.find({ email: true }).sort({ createdAt: -1 }).limit(8),
  ]);
  const students = new Map((await Student.find({ id: { $in: log.map((n) => n.userId) } }).select('id email')).map((s) => [s.id, s.email]));
  res.json({
    announcements: announcements.map((a) => ({ id: String(a._id), subject: a.subject, body: a.body, audience: a.audience, count: a.count, by: a.by, createdAt: a.createdAt })),
    log: log.map((n) => ({ subject: n.subject || n.msg, to: students.get(n.userId) || n.userId, createdAt: n.createdAt })),
  });
});

const sendAnnouncement = wrap(async (req, res) => {
  const { audience, studentId, subject, body } = req.body;
  const list = await audienceStudents(audience, studentId);
  if (!list.length) throw bad('No students match this audience.', 'NO_RECIPIENTS');
  await notifyMany(list, subject, body);
  const a = await Announcement.create({ subject, body, audience, count: list.length, by: req.user.fullName });
  res.status(201).json({ announcement: { id: String(a._id), subject, audience, count: list.length, createdAt: a.createdAt } });
});

/* ---------- fees report (FR17) ---------- */
const feesReport = wrap(async (_req, res) => {
  const [students, feeMap] = await Promise.all([Student.find().sort({ id: 1 }), allFees()]);
  const rows = students.map((s) => ({ studentId: s.id, fullName: s.fullName, ...totalsOf(rowsFor(s, feeMap.get(s.id) || [])) }));
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  res.json({ rows, totals: { total: sum('total'), paid: sum('paid'), unpaid: sum('unpaid') } });
});

module.exports = {
  overview, listStudents, getStudent, createStudent, importStudents, updateStudent, addFee,
  listDocuments, downloadDocument, approve: decide(true), reject: decide(false),
  listMeetings, createMeeting, listNotifications, sendAnnouncement, feesReport,
};

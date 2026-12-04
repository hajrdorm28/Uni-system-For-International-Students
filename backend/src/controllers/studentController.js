const fs = require('fs');
const crypto = require('crypto');
const { Student, Fee, Notification, PrintTemplate, PrintLog } = require('../models');
const { rowsFor, progressOf, totalsOf, LABELS, SERVICE_KEYS } = require('../services/serviceRows');
const { removeFile, filePath } = require('../middleware/upload');
const { bad, notFound, conflict, wrap } = require('../utils/errors');
const { escapeHtml } = require('../utils/helpers');

const profile = (s) => ({
  id: s.id, studentNo: s.id, username: s.username, fullName: s.fullName, email: s.email, phone: s.phone,
  nationality: s.nationality, passportNumber: s.passportNumber, dob: s.dob, faculty: s.faculty, program: s.program,
});

const feesOf = (studentId) => Fee.find({ studentId }).sort({ createdAt: 1 });

/** Locate the record (embedded service or additional fee) the request is about. Only the owner's data is reachable. */
async function resolveItem(student, key, feeId) {
  if (!SERVICE_KEYS.includes(key)) throw notFound('Unknown service.');
  if (key === 'additional') {
    if (!feeId) throw bad('feeId is required for additional fees.', 'FEE_ID_REQUIRED');
    const fee = await Fee.findOne({ _id: String(feeId), studentId: student.id }).catch(() => null);
    if (!fee) throw notFound('Fee not found.');
    return { rec: fee, label: fee.name, amount: fee.amount, save: () => fee.save() };
  }
  return { rec: student.services[key], label: LABELS[key], amount: key === 'medical' ? 0 : student.fees[key] || 0, save: () => student.save() };
}

const me = wrap(async (req, res) => res.json({ student: profile(req.student) }));

const services = wrap(async (req, res) => {
  const rows = rowsFor(req.student, await feesOf(req.student.id));
  res.json({ services: rows, progress: progressOf(rows), fees: totalsOf(rows) });
});

const service = wrap(async (req, res) => {
  const { key } = req.params;
  const rows = rowsFor(req.student, await feesOf(req.student.id));
  const feeId = req.query.feeId ? String(req.query.feeId) : null;
  const row = rows.find((r) => r.key === key && (r.feeId || null) === feeId);
  if (!row) throw notFound('Service not found.');
  res.json({ service: row });
});

/** Upload the signed paper / receipt. Allowed only when not started or rejected (FR8). */
const uploadDocument = wrap(async (req, res) => {
  const file = req.file;
  try {
    const { rec, save } = await resolveItem(req.student, req.params.key, req.query.feeId);
    if (rec.status === 'pending' || rec.status === 'approved') {
      throw conflict('This item is locked: it is already pending review or completed.', 'LOCKED');
    }
    const previous = await currentStoredName(req.student, req.params.key, req.query.feeId);
    rec.doc = { name: String(file.originalname).slice(0, 200), type: file.mimetype, size: file.size, uploadedAt: new Date(), storedName: file.filename };
    rec.status = 'pending';
    rec.reason = '';
    rec.updatedAt = new Date();
    await save();
    removeFile(previous);
  } catch (e) {
    removeFile(file.filename); // do not keep orphan files
    throw e;
  }
  const rows = rowsFor(req.student, await feesOf(req.student.id));
  const feeId = req.query.feeId ? String(req.query.feeId) : null;
  res.status(201).json({ service: rows.find((r) => r.key === req.params.key && (r.feeId || null) === feeId) });
});

async function currentStoredName(student, key, feeId) {
  if (key === 'additional') {
    const f = await Fee.findOne({ _id: String(feeId), studentId: student.id }).select('+doc.storedName');
    return f && f.doc && f.doc.storedName;
  }
  const s = await Student.findById(student._id).select(`+services.${key}.doc.storedName`);
  const d = s && s.services[key].doc;
  return d && d.storedName;
}

/** Download/preview the student's own uploaded file. */
const downloadDocument = wrap(async (req, res) => {
  const { rec } = await resolveItem(req.student, req.params.key, req.query.feeId);
  const stored = await currentStoredName(req.student, req.params.key, req.query.feeId);
  if (!rec.doc || !stored || !fs.existsSync(filePath(stored))) throw notFound('File not available.');
  res.type(rec.doc.type);
  res.set('Content-Disposition', `inline; filename="${encodeURIComponent(rec.doc.name)}"`);
  res.sendFile(filePath(stored));
});

/* ---------- printable paper (FR7) ---------- */
const PURPOSE = { enrollment: 'Tuition Fee', book: 'Book Fee', residency: 'Residency Fee', additional: 'Additional Fee', medical: 'Medical Examination' };
const camel = (s) => s.toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase());

function renderTemplate(tpl, student) {
  return tpl.fields.reduce((html, f) => {
    let v = f.source_entity === 'STUDENT' ? student[camel(f.source_column)] : undefined;
    if (v == null || v === '') {
      if (f.is_required && f.default_value == null) throw new Error(`Missing required value for ${f.placeholder_key}`);
      v = f.default_value || '';
    }
    return html.split(f.placeholder_key).join(escapeHtml(v));
  }, tpl.body_html);
}

const paper = wrap(async (req, res) => {
  const { key } = req.params;
  const { label, amount } = await resolveItem(req.student, key, req.query.feeId);
  const tpl = await PrintTemplate.findOne({ payment_purpose: PURPOSE[key], is_active: true });
  let html = null; let status = 'SUCCESS'; let error = '';
  if (tpl) {
    try { html = renderTemplate(tpl, req.student); } catch (e) { status = 'FAILED'; error = e.message.slice(0, 300); }
  }
  const referenceNo = `PR-${new Date().getFullYear()}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  await PrintLog.create({
    reference_no: referenceNo, student_id: req.student.id, template_id: tpl ? tpl._id : null,
    template_version: tpl ? tpl.version : null, requested_by_user_id: req.user._id, status, error_message: error,
  });
  res.status(201).json({
    referenceNo,
    paper: { student: profile(req.student), service: label, key, amount, date: new Date().toISOString().slice(0, 10) },
    template: html ? { code: tpl.code, version: tpl.version, html } : null,
  });
});

/* ---------- notifications ---------- */
const notificationsList = wrap(async (req, res) => {
  const list = await Notification.find({ userId: req.student.id }).sort({ createdAt: -1, _id: -1 });
  res.json({
    unread: list.filter((n) => !n.read).length,
    notifications: list.map((n) => ({
      id: String(n._id), subject: n.subject || n.msg, body: n.subject ? n.msg : '', read: n.read, email: n.email, createdAt: n.createdAt,
    })),
  });
});

const markAllRead = wrap(async (req, res) => {
  await Notification.updateMany({ userId: req.student.id, read: false }, { $set: { read: true } });
  res.json({ unread: 0 });
});

module.exports = { me, services, service, uploadDocument, downloadDocument, paper, notificationsList, markAllRead, profile, feesOf };

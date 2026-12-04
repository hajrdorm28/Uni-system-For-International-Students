/*
 * Builds the "service rows" the Frontend renders (profile tiles, service page, staff details).
 * Stored status values follow the dump (notstarted|pending|approved|rejected);
 * the API exposes the Frontend vocabulary (not_started|pending|completed|rejected).
 */
const BASE_KEYS = ['medical', 'enrollment', 'book', 'residency'];
const SERVICE_KEYS = [...BASE_KEYS, 'additional'];
const LABELS = {
  medical: 'Medical Examination',
  enrollment: 'Enrollment Fees',
  book: 'Book Fees',
  residency: 'Residency Fees',
  additional: 'Additional Fees',
};

const STATUS_OUT = { notstarted: 'not_started', pending: 'pending', approved: 'completed', rejected: 'rejected' };
const statusOut = (s) => STATUS_OUT[s] || 'not_started';

const uploadOut = (doc, reason) =>
  doc && doc.name
    ? { fileName: doc.name, type: doc.type, size: doc.size, date: doc.uploadedAt, note: reason || '' }
    : null;

function rowsFor(student, fees = []) {
  const rows = BASE_KEYS.map((k) => {
    const s = (student.services && student.services[k]) || {};
    return {
      key: k,
      feeId: null,
      label: LABELS[k],
      amount: k === 'medical' ? 0 : (student.fees && student.fees[k]) || 0,
      status: statusOut(s.status),
      reason: s.reason || '',
      due: null,
      upload: uploadOut(s.doc, s.reason),
    };
  });
  fees.forEach((f) =>
    rows.push({
      key: 'additional',
      feeId: String(f._id),
      label: f.name,
      amount: f.amount,
      status: statusOut(f.status),
      reason: f.reason || '',
      due: f.due || null,
      upload: uploadOut(f.doc, f.reason),
    })
  );
  return rows;
}

const progressOf = (rows) => {
  const done = rows.filter((r) => r.status === 'completed').length;
  return { done, total: rows.length, pct: rows.length ? Math.round((done / rows.length) * 100) : 0 };
};

const totalsOf = (rows) => {
  let total = 0;
  let paid = 0;
  rows.forEach((r) => {
    total += r.amount;
    if (r.status === 'completed') paid += r.amount;
  });
  return { total, paid, unpaid: total - paid };
};

module.exports = { BASE_KEYS, SERVICE_KEYS, LABELS, rowsFor, progressOf, totalsOf, statusOut };

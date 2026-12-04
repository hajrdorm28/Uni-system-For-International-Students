const { Notification } = require('../models');
const { sendMail } = require('./mailer');

/** Store an in-app notification and email it to the student (FR14, FR15). */
async function notifyStudent(student, subject, body = '') {
  await Notification.create({ userId: student.id, subject, msg: body || subject, email: true, read: false });
  sendMail(student.email, subject, body || subject); // not awaited: delivery must not block the request
}

/** Bulk version for group meetings / announcements. */
async function notifyMany(students, subject, body = '') {
  if (!students.length) return;
  await Notification.insertMany(
    students.map((s) => ({ userId: s.id, subject, msg: body || subject, email: true, read: false, createdAt: new Date() }))
  );
  students.forEach((s) => sendMail(s.email, subject, body || subject));
}

module.exports = { notifyStudent, notifyMany };

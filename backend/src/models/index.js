/*
 * Mongoose models. Collection names and field names follow the supplied database dump
 * (users, students, fees, notifications, meetings, print_templates, print_logs).
 * Collections that the dump does not contain but the Frontend needs are marked "ADDED".
 */
const mongoose = require('mongoose');
const { Schema } = mongoose;

const opts = (collection) => ({ collection, versionKey: false });

/* ---------- users (credentials + role) ---------- */
const userSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null, select: false }, // null = student's first login (DOB)
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    role: { type: String, enum: ['STUDENT', 'STAFF'], required: true },
    // Staff profile fields shown on the Frontend profile page (ADDED, optional)
    phone: { type: String, default: '' },
    staffNo: { type: String, default: '' },
    department: { type: String, default: '' },
    // Brute-force protection (ADDED)
    failedLogins: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    passwordChangedAt: { type: Date, default: null, select: false },
  },
  opts('users')
);

/* ---------- students ---------- */
const docSchema = new Schema(
  {
    name: String,
    type: String,
    size: Number,
    uploadedAt: Date,
    storedName: { type: String, select: false }, // ADDED: where the file lives on disk (never exposed)
  },
  { _id: false }
);
const serviceSchema = {
  status: { type: String, enum: ['notstarted', 'pending', 'approved', 'rejected'], default: 'notstarted' },
  doc: { type: docSchema, default: null },
  reason: { type: String, default: '' },
  updatedAt: { type: Date, default: null },
};
const studentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    nationality: { type: String, default: '' },
    passportNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    dob: { type: String, required: true }, // YYYY-MM-DD (as in the dump)
    program: { type: String, default: '' },
    faculty: { type: String, default: '' }, // ADDED: used by the Frontend for group audiences
    fees: {
      enrollment: { type: Number, default: 0, min: 0 },
      book: { type: Number, default: 0, min: 0 },
      residency: { type: Number, default: 0, min: 0 },
    },
    services: {
      medical: serviceSchema,
      enrollment: serviceSchema,
      book: serviceSchema,
      residency: serviceSchema,
    },
  },
  opts('students')
);

/* ---------- fees (additional fees) ---------- */
const feeSchema = new Schema(
  {
    studentId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['notstarted', 'pending', 'approved', 'rejected'], default: 'notstarted' },
    doc: { type: docSchema, default: null },
    reason: { type: String, default: '' },
    due: { type: String, default: '' }, // ADDED: optional due date (Frontend fee form)
    createdAt: { type: Date, default: Date.now },
  },
  opts('fees')
);

/* ---------- notifications ---------- */
const notificationSchema = new Schema(
  {
    userId: { type: String, required: true, index: true }, // student id (as in the dump)
    subject: { type: String, default: '' }, // ADDED: Frontend shows subject + body
    msg: { type: String, required: true },
    email: { type: Boolean, default: true },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  opts('notifications')
);

/* ---------- meetings ---------- */
const meetingSchema = new Schema(
  {
    studentId: { type: String, default: null, index: true }, // null for group meetings
    audience: { type: String, default: 'student' }, // student | all | faculty:<name>
    recipients: { type: Number, default: 1 },
    date: { type: String, required: true }, // YYYY-MM-DD
    time: { type: String, required: true }, // HH:MM
    place: { type: String, required: true },
    note: { type: String, default: '' },
    createdBy: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  opts('meetings')
);

/* ---------- print templates / logs (structure from the ERD + dump) ---------- */
const printTemplateSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name: String,
    description: String,
    payment_purpose: String,
    body_html: String,
    version: { type: Number, default: 1 },
    is_active: { type: Boolean, default: true },
    fields: [
      new Schema(
        {
          placeholder_key: String,
          source_entity: String,
          source_column: String,
          format_string: { type: String, default: null },
          default_value: { type: String, default: null },
          is_required: { type: Boolean, default: false },
        },
        { _id: false }
      ),
    ],
  },
  opts('print_templates')
);

const printLogSchema = new Schema(
  {
    reference_no: { type: String, required: true, unique: true },
    student_id: { type: String, required: true, index: true },
    template_id: { type: Schema.Types.ObjectId, default: null },
    template_version: { type: Number, default: null },
    requested_by_user_id: { type: Schema.Types.ObjectId, required: true },
    status: { type: String, enum: ['SUCCESS', 'FAILED'], default: 'SUCCESS' },
    error_message: { type: String, default: '' },
    printed_at: { type: Date, default: Date.now },
  },
  opts('print_logs')
);

/* ---------- ADDED collections required by Frontend features ---------- */
const passwordResetSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    role: { type: String, enum: ['STUDENT', 'STAFF'], required: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  opts('password_resets')
);

const announcementSchema = new Schema(
  {
    subject: { type: String, required: true },
    body: { type: String, required: true },
    audience: { type: String, required: true },
    count: { type: Number, default: 0 },
    by: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  opts('announcements')
);

const messageSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  opts('messages')
);

const m = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);

module.exports = {
  User: m('User', userSchema),
  Student: m('Student', studentSchema),
  Fee: m('Fee', feeSchema),
  Notification: m('Notification', notificationSchema),
  Meeting: m('Meeting', meetingSchema),
  PrintTemplate: m('PrintTemplate', printTemplateSchema),
  PrintLog: m('PrintLog', printLogSchema),
  PasswordReset: m('PasswordReset', passwordResetSchema),
  Announcement: m('Announcement', announcementSchema),
  Message: m('Message', messageSchema),
};

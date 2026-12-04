const bcrypt = require('bcryptjs');
const config = require('../config/env');
const { User, Student, PasswordReset } = require('../models');
const { signToken } = require('../services/tokens');
const { sendMail } = require('../services/mailer');
const { AppError, bad, unauthorized, wrap } = require('../utils/errors');
const { digits, normPassport, safeEqual, sha256, randomToken } = require('../utils/helpers');

// Used to keep response time similar when the account does not exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);
const INVALID = () => unauthorized('Invalid credentials.', 'INVALID_CREDENTIALS');

const publicUser = (u, extra = {}) => ({
  id: String(u._id), username: u.username, fullName: u.fullName, email: u.email, role: u.role,
  ...(u.role === 'STAFF' ? { phone: u.phone, staffNo: u.staffNo, department: u.department } : {}),
  ...extra,
});

/** Find the account for a student identifier: passport number, username or student ID. */
async function findStudentUser(identifier) {
  const raw = String(identifier || '').trim();
  const student = await Student.findOne({
    $or: [{ passportNumber: normPassport(raw) }, { username: raw.toLowerCase() }, { id: raw }],
  });
  if (!student) return {};
  const user = await User.findOne({ username: student.username, role: 'STUDENT' }).select('+passwordHash +failedLogins +lockUntil +passwordChangedAt');
  return { user, student };
}

async function registerFailure(user) {
  user.failedLogins = (user.failedLogins || 0) + 1;
  if (user.failedLogins >= config.maxFailedLogins) {
    user.lockUntil = new Date(Date.now() + config.lockMinutes * 60000);
    user.failedLogins = 0;
  }
  await user.save();
}

/** Check the secret: the password, or (students without a password yet) the date of birth YYYYMMDD. */
async function secretMatches(user, student, secret) {
  if (user && user.passwordHash) return bcrypt.compare(secret, user.passwordHash);
  await bcrypt.compare(secret, DUMMY_HASH);
  if (user && !user.passwordHash && student) {
    const d = digits(student.dob);
    return d.length === 8 && safeEqual(digits(secret), d);
  }
  return false;
}

/** Factory: one login handler per role, bound to a different lookup. */
const loginFor = (role) =>
  wrap(async (req, res) => {
    const { identifier, secret } = req.body;
    let user; let student;
    if (role === 'STUDENT') ({ user, student } = await findStudentUser(identifier));
    else user = await User.findOne({ username: String(identifier).trim().toLowerCase(), role: 'STAFF' }).select('+passwordHash +failedLogins +lockUntil +passwordChangedAt');

    if (user && user.lockUntil && user.lockUntil > new Date()) {
      const e = new AppError(429, 'Too many failed attempts. Try again later.', 'ACCOUNT_LOCKED');
      e.retryAfter = Math.ceil((user.lockUntil - Date.now()) / 1000);
      throw e;
    }
    const ok = await secretMatches(user, student, secret);
    if (!user || !ok) {
      if (user) await registerFailure(user);
      throw INVALID();
    }
    if (user.failedLogins || user.lockUntil) { user.failedLogins = 0; user.lockUntil = null; await user.save(); }

    res.json({
      token: signToken(user),
      expiresIn: config.jwtExpiresIn,
      user: publicUser(user, role === 'STUDENT' ? { studentId: student.id, mustSetPassword: !user.passwordHash } : {}),
    });
  });

const loginStudent = loginFor('STUDENT');
const loginStaff = loginFor('STAFF');

/** Sliding session: a valid token is exchanged for a fresh one (called while the user is active). */
const refresh = wrap(async (req, res) => res.json({ token: signToken(req.user), expiresIn: config.jwtExpiresIn }));

const me = wrap(async (req, res) => {
  res.json({ user: publicUser(req.user, req.student ? { studentId: req.student.id } : {}) });
});

const changePassword = wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  const ok = await secretMatches(user, req.student, currentPassword);
  if (!ok) throw bad('Current password is incorrect.', 'WRONG_CURRENT_PASSWORD');
  user.passwordHash = await bcrypt.hash(newPassword, config.bcryptRounds);
  user.passwordChangedAt = new Date();
  await user.save();
  res.json({ message: 'Password changed.', token: signToken(user) }); // old tokens are now invalid
});

/* ---------- forgot / reset password ---------- */
const GENERIC = { message: 'If the details match an account, a reset link has been emailed.' };

const forgotFor = (role) =>
  wrap(async (req, res) => {
    const { identifier, email } = req.body;
    const mail = email.trim().toLowerCase();
    let user = null;
    if (role === 'STUDENT') {
      const r = await findStudentUser(identifier);
      if (r.user && r.user.email === mail && r.student.email === mail) user = r.user;
    } else {
      const u = await User.findOne({ username: String(identifier).trim().toLowerCase(), role: 'STAFF' });
      if (u && u.email === mail) user = u;
    }
    if (user) {
      await PasswordReset.deleteMany({ userId: user._id });
      const token = randomToken(32);
      await PasswordReset.create({
        tokenHash: sha256(token), role, userId: user._id, expiresAt: new Date(Date.now() + config.resetMinutes * 60000),
      });
      const link = `${config.frontendUrl}/reset.html?token=${token}`;
      sendMail(user.email, 'Password reset', `Use this link to choose a new password (valid ${config.resetMinutes} minutes, single use):\n${link}`);
    }
    res.json(GENERIC); // identical response whether or not an account matched
  });

const findReset = (token) => PasswordReset.findOne({ tokenHash: sha256(String(token)), expiresAt: { $gt: new Date() } });

const checkReset = wrap(async (req, res) => {
  const r = await findReset(req.params.token);
  if (!r) throw bad('This link is invalid or has expired.', 'INVALID_RESET_TOKEN');
  res.json({ valid: true, role: r.role.toLowerCase() });
});

const resetPassword = wrap(async (req, res) => {
  const { token, newPassword } = req.body;
  const r = await findReset(token);
  if (!r) throw bad('This link is invalid or has expired.', 'INVALID_RESET_TOKEN');
  const user = await User.findById(r.userId).select('+passwordHash');
  if (!user) throw bad('This link is invalid or has expired.', 'INVALID_RESET_TOKEN');
  user.passwordHash = await bcrypt.hash(newPassword, config.bcryptRounds);
  user.passwordChangedAt = new Date();
  user.failedLogins = 0; user.lockUntil = null;
  await user.save();
  await PasswordReset.deleteMany({ userId: user._id }); // single use
  res.json({ message: 'Password updated. You can sign in now.', role: user.role.toLowerCase() });
});

module.exports = {
  loginStudent, loginStaff, refresh, me, changePassword, publicUser,
  forgotStudent: forgotFor('STUDENT'), forgotStaff: forgotFor('STAFF'), checkReset, resetPassword,
};

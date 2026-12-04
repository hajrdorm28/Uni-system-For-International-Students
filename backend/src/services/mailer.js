const nodemailer = require('nodemailer');
const config = require('../config/env');

let transporter = null;
function getTransport() {
  if (transporter) return transporter;
  transporter = config.smtp.host
    ? nodemailer.createTransport({
        host: config.smtp.host,
        port: config.smtp.port,
        secure: config.smtp.secure,
        auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
      })
    : null;
  return transporter;
}

/**
 * Fire-and-forget email. Failures are logged (without content) and never break the request.
 * Without SMTP_HOST the message is only logged to the console (development).
 */
function sendMail(to, subject, text) {
  const t = getTransport();
  if (!t) {
    if (!config.isProd && process.env.NODE_ENV !== 'test') console.log(`[mail:dev] to=${to} subject="${subject}"\n${text}\n`);
    return Promise.resolve();
  }
  return t
    .sendMail({ from: config.smtp.from, to, subject, text })
    .catch((e) => console.error('[mail] delivery failed:', e.code || e.message));
}

module.exports = { sendMail };

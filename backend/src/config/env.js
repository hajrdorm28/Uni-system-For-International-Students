require('dotenv').config();
const path = require('path');

const num = (v, d) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));
const isProd = process.env.NODE_ENV === 'production';

const config = {
  env: process.env.NODE_ENV || 'development',
  isProd,
  port: num(process.env.PORT, 4000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/uni_international',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m', // = inactivity timeout (frontend: 15 min)
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:8080,http://127.0.0.1:8080')
    .split(',').map((s) => s.trim()).filter(Boolean),
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:8080').replace(/\/$/, ''),
  uploadDir: path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads')),
  maxUploadBytes: num(process.env.MAX_UPLOAD_MB, 5) * 1024 * 1024,
  bcryptRounds: num(process.env.BCRYPT_ROUNDS, 12),
  maxFailedLogins: num(process.env.MAX_FAILED_LOGINS, 5),
  lockMinutes: num(process.env.LOCK_MINUTES, 5),
  resetMinutes: num(process.env.RESET_TOKEN_MINUTES, 30),
  defaultFees: {
    enrollment: num(process.env.DEFAULT_FEE_ENROLLMENT, 1200),
    book: num(process.env.DEFAULT_FEE_BOOK, 350),
    residency: num(process.env.DEFAULT_FEE_RESIDENCY, 600),
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: num(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'Student Affairs <no-reply@university.example>',
  },
};

if (!config.jwtSecret || config.jwtSecret.length < 32) {
  if (isProd) {
    throw new Error('JWT_SECRET must be set (min 32 characters) in production.');
  }
  // Development/test fallback only. Never used in production.
  config.jwtSecret = 'dev-only-insecure-secret-change-me-0123456789';
  console.warn('[config] JWT_SECRET missing/short: using an insecure development secret.');
}

module.exports = config;

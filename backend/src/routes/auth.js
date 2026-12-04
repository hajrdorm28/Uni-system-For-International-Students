const router = require('express').Router();
const { z } = require('zod');
const rateLimit = require('express-rate-limit');
const c = require('../controllers/authController');
const { validate } = require('../middleware/validate');
const { requireAny } = require('../middleware/auth');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' } },
});

const str = (max = 200) => z.string().trim().min(1).max(max);
const loginBody = z.object({ identifier: str(100), secret: z.string().min(1).max(200) }).strict();
const forgotBody = z.object({ identifier: str(100), email: z.string().trim().email().max(200) }).strict();
const pw = z.string().min(8, 'Password must be at least 8 characters.').max(200);
const resetBody = z.object({ token: str(200), newPassword: pw, confirmPassword: z.string().optional() }).strict()
  .refine((d) => d.confirmPassword === undefined || d.confirmPassword === d.newPassword, { message: 'Passwords do not match.', path: ['confirmPassword'] });
const changeBody = z.object({ currentPassword: z.string().min(1).max(200), newPassword: pw, confirmPassword: z.string().optional() }).strict()
  .refine((d) => d.confirmPassword === undefined || d.confirmPassword === d.newPassword, { message: 'Passwords do not match.', path: ['confirmPassword'] });

// Separate sign-in endpoints per user type.
router.post('/student/login', limiter, validate(loginBody), c.loginStudent);
router.post('/staff/login', limiter, validate(loginBody), c.loginStaff);

router.post('/student/forgot-password', limiter, validate(forgotBody), c.forgotStudent);
router.post('/staff/forgot-password', limiter, validate(forgotBody), c.forgotStaff);
router.get('/reset-password/:token', limiter, c.checkReset);
router.post('/reset-password', limiter, validate(resetBody), c.resetPassword);

// Any signed-in user (role is taken from the token, never from the request).
router.get('/me', requireAny, c.me);
router.post('/refresh', requireAny, c.refresh);
router.put('/password', requireAny, validate(changeBody), c.changePassword);

module.exports = router;

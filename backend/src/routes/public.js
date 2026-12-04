const router = require('express').Router();
const { z } = require('zod');
const rateLimit = require('express-rate-limit');
const { Message } = require('../models');
const { validate } = require('../middleware/validate');
const { wrap } = require('../utils/errors');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' } },
});
const body = z.object({
  name: z.string().trim().min(1).max(120), email: z.string().trim().email().max(200),
  subject: z.string().trim().min(1).max(200), message: z.string().trim().min(1).max(3000),
}).strict();

router.get('/health', (_req, res) => res.json({ status: 'ok' }));
// Landing-page contact form (home.js).
router.post('/contact', limiter, validate(body), wrap(async (req, res) => {
  await Message.create(req.body);
  res.status(201).json({ message: 'Message received.' });
}));

module.exports = router;

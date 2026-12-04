const { User, Student } = require('../models');
const { verifyToken } = require('../services/tokens');
const { unauthorized, forbidden, wrap } = require('../utils/errors');

/**
 * authenticate(...roles): requires a valid Bearer token whose audience/role is one of `roles`.
 * With no roles, any signed-in user is accepted. Loads req.user (and req.student for students).
 */
const authenticate = (...roles) =>
  wrap(async (req, _res, next) => {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized();

    let payload;
    try {
      payload = verifyToken(token); // signature, expiry, audience (student|staff)
    } catch (e) {
      throw unauthorized(e.name === 'TokenExpiredError' ? 'Session expired. Please sign in again.' : 'Invalid token.',
        e.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN');
    }
    if (roles.length && !roles.includes(payload.role)) throw forbidden();

    const user = await User.findById(payload.sub).select('+passwordChangedAt');
    if (!user || user.role !== payload.role) throw unauthorized('Invalid token.', 'INVALID_TOKEN');
    // Tokens issued before the last password change (different version claim) are no longer valid.
    const version = user.passwordChangedAt ? user.passwordChangedAt.getTime() : 0;
    if (payload.pv !== version) throw unauthorized('Session expired. Please sign in again.', 'TOKEN_EXPIRED');
    req.user = user;
    if (user.role === 'STUDENT') {
      req.student = await Student.findOne({ username: user.username });
      if (!req.student) throw unauthorized('Invalid token.', 'INVALID_TOKEN');
    }
    next();
  });

module.exports = { authenticate, requireStudent: authenticate('STUDENT'), requireStaff: authenticate('STAFF'), requireAny: authenticate() };

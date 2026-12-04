const jwt = require('jsonwebtoken');
const config = require('../config/env');

// The JWT audience is the role. A student token is cryptographically rejected on staff routes and vice versa.
const AUD = { STUDENT: 'student', STAFF: 'staff' };

function signToken(user) {
  return jwt.sign({ role: user.role, pv: user.passwordChangedAt ? user.passwordChangedAt.getTime() : 0 }, config.jwtSecret, {
    subject: String(user._id),
    audience: AUD[user.role],
    expiresIn: config.jwtExpiresIn,
    algorithm: 'HS256',
  });
}

function verifyToken(token, role) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], audience: role ? AUD[role] : Object.values(AUD) });
}

module.exports = { signToken, verifyToken };

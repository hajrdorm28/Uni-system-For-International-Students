class AppError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
    this.expose = true;
  }
}

const bad = (m, c) => new AppError(400, m, c);
const unauthorized = (m = 'Authentication required.', c = 'UNAUTHENTICATED') => new AppError(401, m, c);
const forbidden = (m = 'You do not have access to this resource.', c = 'FORBIDDEN') => new AppError(403, m, c);
const notFound = (m = 'Not found.', c = 'NOT_FOUND') => new AppError(404, m, c);
const conflict = (m, c = 'CONFLICT') => new AppError(409, m, c);

// Wrap async route handlers so rejections reach the error middleware.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { AppError, bad, unauthorized, forbidden, notFound, conflict, wrap };

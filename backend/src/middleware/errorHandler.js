const config = require('../config/env');

const notFoundHandler = (_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let status = err.status || 500;
  let code = err.code;
  let message = err.expose ? err.message : 'Something went wrong. Please try again later.';

  if (err.name === 'ValidationError' && err.errors) { // mongoose
    status = 400; code = 'VALIDATION_ERROR'; message = 'Validation failed.';
  } else if (err.code === 11000) { // duplicate key
    status = 409; code = 'DUPLICATE'; message = 'A record with the same unique value already exists.';
  } else if (err.name === 'CastError') {
    status = 400; code = 'BAD_ID'; message = 'Invalid identifier.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400; code = 'BAD_JSON'; message = 'Malformed JSON body.';
  } else if (err.type === 'entity.too.large') {
    status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'Request body too large.';
  }

  if (status >= 500) console.error('[error]', err); // details only go to the server log
  const body = { error: { code: code || (status >= 500 ? 'SERVER_ERROR' : 'ERROR'), message } };
  if (err.details) body.error.details = err.details;
  if (err.retryAfter) { res.set('Retry-After', String(err.retryAfter)); body.error.retryAfterSeconds = err.retryAfter; }
  if (!config.isProd && status >= 500) body.error.debug = err.message;
  res.status(status).json(body);
};

module.exports = { notFoundHandler, errorHandler };

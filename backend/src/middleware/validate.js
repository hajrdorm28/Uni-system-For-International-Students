const { bad } = require('../utils/errors');

/** validate(schema, 'body'|'query'|'params') replaces req[part] with the parsed (stripped) value. */
const validate = (schema, part = 'body') => (req, _res, next) => {
  const r = schema.safeParse(req[part]);
  if (!r.success) {
    const err = bad('Validation failed.', 'VALIDATION_ERROR');
    err.details = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(err);
  }
  req[part] = r.data;
  next();
};

module.exports = { validate };

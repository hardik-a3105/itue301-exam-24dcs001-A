// Global error handler (registered LAST). Always returns { success:false, message } and never a stack trace.
// Maps database / library errors to meaningful JSON instead of leaking raw Mongoose errors.
// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = err.statusCode || err.status || 500;
  let message = err.message || 'Something went wrong';
  let errors;

  if (err.name === 'ValidationError' && err.errors) {
    // Mongoose schema validation (required / min / max / enum / match)
    status = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => e.message);
  } else if (err.code === 11000) {
    // Duplicate key (unique index), e.g. email already registered
    status = 409;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'value';
    message = field === 'email' ? 'Email is already registered' : `Duplicate value for ${field}`;
  } else if (err.name === 'CastError') {
    // Invalid ObjectId etc.
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Invalid or expired token';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON in request body';
  }

  if (status >= 500) {
    console.error('[ERROR]', err); // full detail stays on the server only
    message = 'Internal server error';
  }

  res.status(status).json({ success: false, message, ...(errors ? { errors } : {}) });
};

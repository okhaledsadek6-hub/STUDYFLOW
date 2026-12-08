const { ZodError } = require('zod');
const env = require('../config/env');

class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function notFound(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Centralized error handler: every failure leaves the API as { status:'error', message, details? }.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;
  let details = err.details;

  if (err instanceof ZodError) {
    status = 400; message = 'Validation failed.';
    details = err.issues.map(i => ({ field: i.path.join('.'), message: i.message }));
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 400; message = 'Validation failed.';
    details = Object.values(err.errors).map(e => ({ field: e.path, message: e.message }));
  } else if (err.name === 'CastError') {
    status = 400; message = 'Invalid identifier.';
  } else if (err.code === 11000) {
    status = 409; message = 'A record with these values already exists.';
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    status = 413; message = 'File is too large (max 5 MB).';
  } else if (err.name === 'MulterError') {
    status = 400; message = 'Invalid file upload.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400; message = 'Malformed JSON body.';
  } else if (err.type === 'entity.too.large') {
    status = 413; message = 'Request body is too large.';
  }

  if (status >= 500) {
    console.error(err);
    if (env.nodeEnv === 'production') message = 'Internal server error.';
  }
  res.status(status).json({ status: 'error', message, ...(details ? { details } : {}) });
}

module.exports = { AppError, notFound, errorHandler };

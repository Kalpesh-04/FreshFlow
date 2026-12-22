class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.path}`, 404));
}

function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.isOperational ? err.message : 'An unexpected error occurred. Please try again later.';
  let details = err.isOperational ? err.details || undefined : undefined;

  // Map database & parser errors to safe generic messages (never expose SQL, schema, or paths)
  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'A record with this unique value already exists';
    details = undefined;
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
    statusCode = 400;
    message = 'Referenced record does not exist or is currently in use';
    details = undefined;
  } else if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    statusCode = 400;
    message = 'One or more values failed validation constraints';
    details = undefined;
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    message = 'Uploaded file exceeds the maximum allowed size';
    details = undefined;
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload';
    details = undefined;
  } else if (statusCode >= 500) {
    // Always mask unexpected server/database errors from clients
    message = 'Internal server error';
    details = undefined;
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[FreshFlow Server Error]', err.message);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.code && err.isOperational ? { code: err.code } : {}),
    ...(details ? { details } : {}),
  });
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = { AppError, notFoundHandler, errorHandler, asyncHandler };

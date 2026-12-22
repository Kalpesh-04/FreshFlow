const { validationResult } = require('express-validator');
const { AppError } = require('./errorHandler');

function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((e) => ({
      field: e.path || e.param,
      message: e.msg,
    }));
    return next(new AppError('Validation failed', 400, formatted));
  }
  next();
}

module.exports = { handleValidation };

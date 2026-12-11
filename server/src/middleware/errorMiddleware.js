const env = require('../config/env');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
}

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  const errors = err.errors || undefined;

  if (err.code === 'P2002') {
    statusCode = 409;
    message = 'Resource already exists';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired token';
  }

  if (statusCode === 500 && env.nodeEnv === 'production') {
    message = 'Internal server error';
  }

  if (env.nodeEnv !== 'test' && statusCode === 500) {
    console.error(err);
  }

  const body = {
    success: false,
    message,
  };

  if (errors) {
    body.errors = errors;
  }

  res.status(statusCode).json(body);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};

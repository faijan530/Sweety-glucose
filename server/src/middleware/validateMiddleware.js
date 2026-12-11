const AppError = require('../utils/AppError');

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const errors = formatZodIssues(result.error.issues);
      const message = errors[0]?.message || 'Validation failed';
      return next(new AppError(message, 400, errors));
    }

    req[source] = result.data;
    return next();
  };
}

module.exports = {
  validate,
};

const AppError = require('../utils/AppError');

// Validates req.body, req.params, or req.query against a Zod schema
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid request data', details));
    }

    // Replace input with the sanitized/parsed data from Zod
    req[source] = result.data;
    return next();
  };
}

module.exports = validate;

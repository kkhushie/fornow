import { ApiError } from '../utils/ApiError.js';

/**
 * Validates req[source] with a Zod schema and stores the parsed result in
 * req.valid[source]. Parsed data is what controllers should use.
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || source,
      message: issue.message,
    }));
    return next(ApiError.badRequest(details[0]?.message || 'Invalid input', details));
  }
  req.valid = { ...(req.valid || {}), [source]: result.data };
  next();
};

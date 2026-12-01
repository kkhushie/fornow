import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

/** Rejects malformed :id route params with a clear 400 instead of a cast error. */
export const validateId = (param = 'id') => (req, _res, next) => {
  if (!mongoose.isValidObjectId(req.params[param])) {
    return next(ApiError.badRequest('Invalid id'));
  }
  next();
};

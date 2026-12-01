import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { signToken } from '../middleware/auth.js';
import { fileUrl, removeUploads } from '../middleware/upload.js';
import { verifyCampusGoogleToken } from '../utils/googleAuth.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';

const authResponse = (res, status, user) =>
  res.status(status).json({ success: true, token: signToken(user._id), user });

/** Sign-in (and first-time sign-up) via a verified Google ID token. */
export const googleLogin = asyncHandler(async (req, res) => {
  const { googleId, email, name, picture } = await verifyCampusGoogleToken(req.valid.body.credential);

  let user = await User.findOne({ googleId });
  if (!user) {
    // Same campus email signing in from a new Google session (rare, but
    // possible after a token refresh) still resolves to the one account.
    user = await User.findOne({ email });
    if (user) {
      user.googleId = googleId;
      if (!user.avatar && picture) user.avatar = picture;
      if (!user.city) user.city = env.campusLocation;
      await user.save();
    } else {
      user = await User.create({ name, email, googleId, avatar: picture, city: env.campusLocation });
    }
  }
  authResponse(res, 200, user);
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = req.user;
  const data = req.valid.body;
  for (const key of ['name', 'phone', 'bio']) {
    if (data[key] !== undefined) user[key] = data[key];
  }
  user.city = env.campusLocation;
  if (req.file) {
    const old = user.avatar;
    user.avatar = fileUrl(req.file);
    await user.save();
    if (old) removeUploads([old]);
  } else {
    await user.save();
  }
  res.json({ success: true, user });
});

/**
 * Test-only stand-in for googleLogin: creates/finds a user by email and
 * signs them in without ever contacting Google. Only mounted when
 * NODE_ENV=test (see routes/index.js), so it never exists outside the test
 * run and real sign-in is always through Google.
 */
export const devLogin = asyncHandler(async (req, res) => {
  const { name = 'Test User', email } = req.body;
  if (!email) throw ApiError.badRequest('email is required');
  const normalized = String(email).toLowerCase().trim();
  const domain = `@${env.allowedEmailDomain}`.toLowerCase();
  if (!normalized.endsWith(domain)) {
    throw ApiError.forbidden(`Sign-in is restricted to ${env.allowedEmailDomain} campus accounts.`);
  }
  let user = await User.findOne({ email: normalized });
  if (!user) {
    user = await User.create({ name, email: normalized, googleId: `test-${normalized}`, city: env.campusLocation });
  }
  authResponse(res, 200, user);
});

/** Public profile with the user's active listings. */
export const publicProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('name city bio avatar isVerified createdAt');
  if (!user) throw ApiError.notFound('User not found');
  const listings = await Product.find({ owner: user._id, status: 'active' })
    .sort({ createdAt: -1 })
    .limit(24);
  res.json({ success: true, user, listings });
});

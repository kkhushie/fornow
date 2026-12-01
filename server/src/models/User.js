import mongoose from 'mongoose';

/**
 * User — a person who uses forNow. Every user can act as a Renter, an Owner, or both.
 * Accounts are created only through Google sign-in, restricted to the campus
 * email domain (see authController.js), so there is no password to store.
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    // The stable Google account id ("sub" claim) a sign-in resolves to.
    googleId: { type: String, required: true, unique: true, select: false },
    phone: { type: String, trim: true, maxlength: 20, default: '' },
    city: { type: String, trim: true, maxlength: 60, default: 'DAIICT' },
    bio: { type: String, trim: true, maxlength: 500, default: '' },
    avatar: { type: String, default: '' },
    // User Verification: true for every account, because signing in at all
    // already proved ownership of a real campus email via Google.
    isVerified: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.googleId;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);

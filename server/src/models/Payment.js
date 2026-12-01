import crypto from 'node:crypto';
import mongoose from 'mongoose';

export const PAYMENT_METHODS = ['card', 'upi', 'netbanking', 'wallet'];

/**
 * Payment — a financial transaction tied to a rental. A refund is stored as a
 * separate Payment with type "refund" so the history is never overwritten.
 */
const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['charge', 'refund'], required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    status: { type: String, enum: ['pending', 'successful', 'failed'], default: 'pending' },
    transactionId: { type: String, required: true, unique: true },
    // At most one live charge per Booking: charges use "charge:<bookingId>", so a
    // second simultaneous payment fails on this unique index before any money moves.
    idempotencyKey: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

paymentSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

export const Payment = mongoose.model('Payment', paymentSchema);

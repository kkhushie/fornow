import crypto from 'node:crypto';
import { Payment } from '../models/Payment.js';

export const newTransactionId = (prefix = 'TXN') =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

/**
 * Mock payment gateway. Replace this function with a real provider
 * (e.g. Razorpay or Stripe) — the rest of the app only relies on its result.
 */
export async function chargeWithGateway({ amount, method }) {
  if (!(amount > 0)) return { ok: false, error: 'Invalid amount' };
  return { ok: true, transactionId: newTransactionId('PAY'), method };
}

/** Records a refund to the renter (Refund). */
export async function recordRefund(booking, amount, method, note) {
  if (!(amount > 0)) return null;
  return Payment.create({
    booking: booking._id,
    user: booking.renter._id ?? booking.renter,
    type: 'refund',
    amount: Math.round(amount * 100) / 100,
    method,
    status: 'successful',
    transactionId: newTransactionId('RFD'),
    note,
  });
}

/** The method used for the original successful charge, used for refunds. */
export async function chargeMethod(bookingId) {
  const charge = await Payment.findOne({ booking: bookingId, type: 'charge', status: 'successful' });
  return charge?.method || 'upi';
}

/**
 * Booking rules — the rental workflow as pure functions.
 *
 * This file must not import Express, Mongoose or any other infrastructure.
 * It only knows Rental Statuses, roles (renter / owner) and money amounts,
 * so every rule here can be unit-tested without a database or HTTP server.
 */

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Allowed status changes. `from` lists the statuses an action may start from;
 * `by` is the only role allowed to perform it.
 */
export const TRANSITIONS = {
  approve: { from: ['pending'], to: 'approved', by: 'owner' },
  reject: { from: ['pending'], to: 'rejected', by: 'owner' },
  pay: { from: ['approved'], to: 'confirmed', by: 'renter' },
  handover: { from: ['confirmed'], to: 'active', by: 'owner' },
  return: { from: ['active'], to: 'completed', by: 'owner' },
  cancel: {
    from: { renter: ['pending', 'approved', 'confirmed'], owner: ['approved', 'confirmed'] },
    to: 'cancelled',
    by: ['renter', 'owner'],
  },
};

const ACTION_VERB = {
  approve: 'approve',
  reject: 'reject',
  pay: 'pay for',
  handover: 'start',
  return: 'complete',
  cancel: 'cancel',
};

const ROLE_ERROR = {
  approve: 'Only the owner can approve this request',
  reject: 'Only the owner can reject this request',
  pay: 'Only the renter can pay for this booking',
  handover: 'Only the owner can mark the handover',
  return: 'Only the owner can record the return',
};

/**
 * Decides whether `role` may perform `action` on a booking in `status`.
 * Returns { ok: true, from, to } or { ok: false, code: 403 | 409, message }.
 */
export function checkTransition(action, role, status) {
  const rule = TRANSITIONS[action];
  if (!rule) throw new Error(`Unknown booking action: ${action}`);

  const allowedRoles = Array.isArray(rule.by) ? rule.by : [rule.by];
  if (!allowedRoles.includes(role)) {
    return { ok: false, code: 403, message: ROLE_ERROR[action] || 'You are not allowed to do this' };
  }

  const from = Array.isArray(rule.from) ? rule.from : rule.from[role];
  if (action === 'cancel' && role === 'owner' && status === 'pending') {
    return { ok: false, code: 409, message: 'Use "Reject" to decline a pending request' };
  }
  if (!from.includes(status)) {
    return { ok: false, code: 409, message: `You cannot ${ACTION_VERB[action]} a booking that is ${status}` };
  }
  return { ok: true, from, to: rule.to };
}

/**
 * Refund owed when a booking is cancelled.
 * Policy: a confirmed (paid) booking cancelled before handover is refunded in full.
 */
export function cancellationRefund({ status, paymentStatus, rentalTotal }) {
  return status === 'confirmed' && paymentStatus === 'successful' ? round2(rentalTotal) : 0;
}

/**
 * Validates a Return and works out the Security Deposit refund.
 * Returns { ok: true, deduction, refund } or { ok: false, message }.
 */
export function settleDeposit({ securityDeposit, condition, deduction = 0 }) {
  const amount = round2(deduction);
  if (!(amount >= 0)) return { ok: false, message: 'Deduction must be zero or more' };
  if (amount > securityDeposit) {
    return {
      ok: false,
      message: `Deduction cannot be more than the security deposit (₹${securityDeposit})`,
    };
  }
  if (condition === 'good' && amount > 0) {
    return { ok: false, message: 'Report damage before deducting from the security deposit' };
  }
  return { ok: true, deduction: amount, refund: round2(securityDeposit - amount) };
}

/** Whole days a product was returned after the end of the Rental Period. */
export function lateDays(endDate, returnedOn) {
  const diff = Math.round((returnedOn.getTime() - endDate.getTime()) / 86400000);
  return diff > 0 ? diff : 0;
}

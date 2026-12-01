import { Booking } from '../models/Booking.js';
import { Product } from '../models/Product.js';
import { Payment } from '../models/Payment.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { checkAvailability, parsePeriod } from '../utils/availability.js';
import { quoteRental } from '../utils/pricing.js';
import { today, formatDay } from '../utils/dates.js';
import { checkTransition, cancellationRefund, settleDeposit, lateDays } from '../domain/bookingRules.js';
import { notify } from '../utils/notify.js';
import { chargeWithGateway, recordRefund, chargeMethod, newTransactionId } from '../utils/payments.js';

const USER_FIELDS = 'name email phone city avatar isVerified';
const PRODUCT_FIELDS = 'title images location pricePerDay securityDeposit status owner';

const populateBooking = (query) =>
  query
    .populate('product', PRODUCT_FIELDS)
    .populate('renter', USER_FIELDS)
    .populate('owner', USER_FIELDS);

const link = (booking) => `/bookings/${booking._id}`;
const titleOf = (booking) => booking.productSnapshot?.title || 'the product';
const idOf = (ref) => (ref && ref._id ? ref._id : ref);

/** Loads a booking the current user takes part in, as renter or owner. */
async function loadBooking(id, user) {
  const booking = await populateBooking(Booking.findById(id));
  if (!booking) throw ApiError.notFound('Booking not found');
  const isRenter = idOf(booking.renter).equals(user._id);
  const isOwner = idOf(booking.owner).equals(user._id);
  if (!isRenter && !isOwner) throw ApiError.notFound('Booking not found');
  return { booking, isRenter, isOwner, role: isOwner ? 'owner' : 'renter' };
}

/**
 * Moves a booking from one of `from` to a new status atomically, so two
 * simultaneous clicks can never both succeed.
 */
async function transition(booking, from, to, actorId, note = '', extra = {}) {
  const updated = await populateBooking(
    Booking.findOneAndUpdate(
      { _id: booking._id, status: { $in: from } },
      {
        $set: { status: to, ...extra },
        $push: { timeline: { status: to, by: actorId, note, at: new Date() } },
      },
      { new: true, runValidators: true }
    )
  );
  if (!updated) {
    const current = await Booking.findById(booking._id).select('status');
    throw ApiError.conflict(
      current ? `This booking is already ${current.status}` : 'Booking not found'
    );
  }
  return updated;
}

/** Applies the pure booking rules and turns a refusal into an HTTP error. */
function authorize(action, role, booking) {
  const result = checkTransition(action, role, booking.status);
  if (!result.ok) throw new ApiError(result.code, result.message);
  return result;
}

/* POST /api/bookings — submit a Rental Request */
export const createBooking = asyncHandler(async (req, res) => {
  const { productId, startDate, endDate, message } = req.valid.body;
  const product = await Product.findById(productId);
  if (!product) throw ApiError.notFound('Listing not found');
  if (product.owner.equals(req.user._id)) {
    throw ApiError.badRequest('You cannot rent your own product');
  }

  const { start, end } = parsePeriod(startDate, endDate);
  const result = await checkAvailability(product, start, end);
  if (!result.available) throw ApiError.conflict(result.reason);

  const duplicate = await Booking.exists({
    product: product._id,
    renter: req.user._id,
    status: { $in: ['pending', 'approved'] },
    startDate: { $lte: end },
    endDate: { $gte: start },
  });
  if (duplicate) {
    throw ApiError.conflict('You already have an open request for this product on these dates');
  }

  const quote = quoteRental(product, start, end);
  const booking = await Booking.create({
    product: product._id,
    renter: req.user._id,
    owner: product.owner,
    productSnapshot: {
      title: product.title,
      image: product.images[0] || '',
      city: product.location.city,
    },
    startDate: start,
    endDate: end,
    days: quote.days,
    pricePerDay: quote.pricePerDay,
    rentalPrice: quote.rentalPrice,
    serviceFee: quote.serviceFee,
    securityDeposit: quote.securityDeposit,
    rentalTotal: quote.rentalTotal,
    message: message || '',
    timeline: [{ status: 'pending', by: req.user._id, note: 'Rental request submitted' }],
  });

  await notify(
    product.owner,
    'request_received',
    `${req.user.name} requested "${product.title}" from ${startDate} to ${endDate}.`,
    link(booking)
  );

  res.status(201).json({ success: true, booking: await populateBooking(Booking.findById(booking._id)) });
});

/* GET /api/bookings?as=renter|owner&status= */
export const listBookings = asyncHandler(async (req, res) => {
  const { as, status } = req.valid.query;
  const filter = as === 'owner' ? { owner: req.user._id } : { renter: req.user._id };
  if (status === 'overdue') {
    filter.status = 'active';
    filter.endDate = { $lt: today() };
  } else if (status) {
    filter.status = status;
  }
  const items = await populateBooking(Booking.find(filter).sort({ createdAt: -1 }).limit(200));
  res.json({ success: true, items });
});

/* GET /api/bookings/:id */
export const getBooking = asyncHandler(async (req, res) => {
  const { booking, isRenter, isOwner } = await loadBooking(req.params.id, req.user);
  const payments = await Payment.find({ booking: booking._id }).sort({ createdAt: 1 });
  res.json({ success: true, booking, payments, role: isOwner ? 'owner' : isRenter ? 'renter' : null });
});

/* PATCH /api/bookings/:id/approve — owner accepts the request */
export const approveBooking = asyncHandler(async (req, res) => {
  const { booking, role } = await loadBooking(req.params.id, req.user);
  const rule = authorize('approve', role, booking);

  const product = await Product.findById(idOf(booking.product));
  if (!product) throw ApiError.conflict('This listing no longer exists');
  const check = await checkAvailability(product, booking.startDate, booking.endDate, {
    excludeBookingId: booking._id,
    ignoreListingStatus: true,
  });
  if (!check.available) throw ApiError.conflict(check.reason);

  const note = req.valid.body.note || '';
  const updated = await transition(booking, rule.from, rule.to, req.user._id, note || 'Request approved', {
    ownerNote: note,
  });

  // Other pending requests for overlapping dates can no longer be accepted.
  const clashing = await Booking.find({
    _id: { $ne: booking._id },
    product: product._id,
    status: 'pending',
    startDate: { $lte: booking.endDate },
    endDate: { $gte: booking.startDate },
  });
  for (const other of clashing) {
    try {
      const reject = checkTransition('reject', 'owner', other.status);
      await transition(other, reject.from, reject.to, req.user._id, 'Dates were booked by another renter');
      await notify(
        other.renter,
        'request_rejected',
        `Your request for "${titleOf(other)}" was declined because those dates were booked.`,
        link(other)
      );
    } catch {
      // Already changed by someone else — nothing to do.
    }
  }

  await notify(
    idOf(booking.renter),
    'request_approved',
    `Your request for "${titleOf(booking)}" was approved. Complete the payment to confirm your booking.`,
    link(booking)
  );
  res.json({ success: true, booking: updated });
});

/* PATCH /api/bookings/:id/reject — owner declines */
export const rejectBooking = asyncHandler(async (req, res) => {
  const { booking, role } = await loadBooking(req.params.id, req.user);
  const rule = authorize('reject', role, booking);
  const note = req.valid.body.note || '';
  const updated = await transition(booking, rule.from, rule.to, req.user._id, note || 'Request declined', {
    ownerNote: note,
  });
  await notify(
    idOf(booking.renter),
    'request_rejected',
    `Your request for "${titleOf(booking)}" was declined.${note ? ` Note: ${note}` : ''}`,
    link(booking)
  );
  res.json({ success: true, booking: updated });
});

/* PATCH /api/bookings/:id/cancel — renter or owner cancels */
export const cancelBooking = asyncHandler(async (req, res) => {
  const { booking, isRenter, role } = await loadBooking(req.params.id, req.user);
  const rule = authorize('cancel', role, booking);

  const reason = req.valid.body.reason || '';
  const refund = cancellationRefund(booking);
  const wasPaid = refund > 0;
  const updated = await transition(booking, rule.from, rule.to, req.user._id, reason || 'Cancelled', {
    cancelledBy: req.user._id,
    cancelReason: reason,
    ...(wasPaid ? { paymentStatus: 'refunded' } : {}),
  });

  // Refund policy: a confirmed booking cancelled before handover is refunded in full.
  if (wasPaid) {
    await recordRefund(
      updated,
      refund,
      await chargeMethod(updated._id),
      'Full refund — booking cancelled before handover'
    );
  }

  const other = isRenter ? idOf(booking.owner) : idOf(booking.renter);
  await notify(
    other,
    'booking_cancelled',
    `${req.user.name} cancelled the booking for "${titleOf(booking)}".${wasPaid ? ' A full refund has been issued.' : ''}`,
    link(booking)
  );
  res.json({ success: true, booking: updated });
});

/* POST /api/bookings/:id/pay — renter pays, booking becomes confirmed */
export const payBooking = asyncHandler(async (req, res) => {
  const { booking, role } = await loadBooking(req.params.id, req.user);
  const rule = authorize('pay', role, booking);
  if (booking.startDate < today()) {
    throw ApiError.conflict('The rental start date has passed. Please send a new request.');
  }

  const { method } = req.valid.body;

  // Reserve the charge first. The unique idempotency key means a second payment
  // for the same Booking is refused here, before the gateway is ever called.
  let payment;
  try {
    payment = await Payment.create({
      booking: booking._id,
      user: req.user._id,
      type: 'charge',
      amount: booking.rentalTotal,
      method,
      status: 'pending',
      transactionId: newTransactionId('PEND'),
      idempotencyKey: `charge:${booking._id}`,
    });
  } catch (err) {
    if (err?.code === 11000) throw ApiError.conflict('This booking is already paid or being paid');
    throw err;
  }

  const result = await chargeWithGateway({ amount: booking.rentalTotal, method });
  if (!result.ok) {
    payment.status = 'failed';
    payment.note = result.error;
    payment.idempotencyKey = `failed:${payment.transactionId}`; // frees the key so the renter can retry
    await payment.save();
    await Booking.updateOne({ _id: booking._id }, { $set: { paymentStatus: 'failed' } });
    throw ApiError.badRequest(`Payment failed: ${result.error}`);
  }
  payment.status = 'successful';
  payment.transactionId = result.transactionId;
  payment.note = 'Rental total paid';
  await payment.save();

  let updated;
  try {
    updated = await transition(booking, rule.from, rule.to, req.user._id, `Paid via ${method}`, {
      paymentStatus: 'successful',
    });
  } catch (err) {
    // The booking changed while paying (e.g. owner cancelled) — give the money back.
    await recordRefund(booking, payment.amount, method, 'Automatic refund — booking was no longer payable');
    throw err;
  }

  await notify(
    idOf(booking.owner),
    'booking_confirmed',
    `${req.user.name} paid for "${titleOf(booking)}". The booking is confirmed for ${formatDay(booking.startDate)}.`,
    link(booking)
  );
  res.json({ success: true, booking: updated, payment });
});

/* PATCH /api/bookings/:id/handover — owner hands the product over; rental starts */
export const handoverBooking = asyncHandler(async (req, res) => {
  const { booking, role } = await loadBooking(req.params.id, req.user);
  const rule = authorize('handover', role, booking);
  if (today() < booking.startDate) {
    throw ApiError.conflict(`The rental starts on ${formatDay(booking.startDate)}. You can mark the handover from that day.`);
  }
  const updated = await transition(booking, rule.from, rule.to, req.user._id, 'Product handed over', {
    handedOverAt: new Date(),
  });
  await notify(
    idOf(booking.renter),
    'rental_started',
    `Your rental of "${titleOf(booking)}" has started. Please return it by ${formatDay(booking.endDate)}.`,
    link(booking)
  );
  res.json({ success: true, booking: updated });
});

/* PATCH /api/bookings/:id/return — owner records the Return (and any damage) */
export const returnBooking = asyncHandler(async (req, res) => {
  const { booking, role } = await loadBooking(req.params.id, req.user);
  const rule = authorize('return', role, booking);

  const { condition, damageNotes = '' } = req.valid.body;
  const deposit = settleDeposit({
    securityDeposit: booking.securityDeposit,
    condition,
    deduction: req.valid.body.depositDeduction ?? 0,
  });
  if (!deposit.ok) throw ApiError.badRequest(deposit.message);
  const depositDeduction = deposit.deduction;
  const depositRefund = deposit.refund;

  const updated = await transition(
    booking,
    rule.from,
    rule.to,
    req.user._id,
    condition === 'good' ? 'Returned in good condition' : `Returned with ${condition.replace('_', ' ')}`,
    {
      returnInfo: {
        returnedAt: new Date(),
        condition,
        damageNotes,
        depositDeduction,
        lateDays: lateDays(booking.endDate, today()),
      },
      ...(depositRefund > 0 ? { paymentStatus: 'partially_refunded' } : {}),
    }
  );

  if (depositRefund > 0) {
    await recordRefund(
      updated,
      depositRefund,
      await chargeMethod(updated._id),
      depositDeduction > 0
        ? `Security deposit refund (₹${depositDeduction} deducted for damage)`
        : 'Security deposit refund'
    );
  }

  await notify(
    idOf(booking.renter),
    'rental_completed',
    `Your rental of "${titleOf(booking)}" is complete.${depositRefund > 0 ? ` ₹${depositRefund} of your deposit has been refunded.` : ''} You can now leave a review.`,
    link(booking)
  );
  res.json({ success: true, booking: updated });
});


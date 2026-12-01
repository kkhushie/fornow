import { Booking, BLOCKING_STATUSES } from '../models/Booking.js';
import { parseDay, rentalDays, today, formatDay } from './dates.js';

/** Mongo filter for bookings that overlap [start, end] (both days inclusive). */
export const overlapFilter = (start, end) => ({
  status: { $in: BLOCKING_STATUSES },
  startDate: { $lte: end },
  endDate: { $gte: start },
});

/**
 * Availability Check — can `product` be rented from `start` to `end`?
 * Returns { available: boolean, reason?: string }.
 */
export async function checkAvailability(product, start, end, options = {}) {
  const { excludeBookingId, ignoreListingStatus = false, ignorePast = false } = options;

  if (!ignoreListingStatus && product.status !== 'active') {
    return { available: false, reason: 'This listing is not currently available for rent' };
  }
  if (end < start) {
    return { available: false, reason: 'End date must be on or after the start date' };
  }
  if (!ignorePast && start < today()) {
    return { available: false, reason: 'Start date cannot be in the past' };
  }

  const days = rentalDays(start, end);
  if (days < (product.minDays || 1)) {
    return { available: false, reason: `Minimum rental duration is ${product.minDays} day(s)` };
  }
  if (product.maxDays && days > product.maxDays) {
    return { available: false, reason: `Maximum rental duration is ${product.maxDays} day(s)` };
  }
  if (product.availableFrom && start < product.availableFrom) {
    return {
      available: false,
      reason: `This product is available from ${formatDay(product.availableFrom)}`,
    };
  }
  if (product.availableTo && end > product.availableTo) {
    return {
      available: false,
      reason: `This product is available until ${formatDay(product.availableTo)}`,
    };
  }

  const filter = { product: product._id, ...overlapFilter(start, end) };
  if (excludeBookingId) filter._id = { $ne: excludeBookingId };
  const clash = await Booking.exists(filter);
  if (clash) {
    return { available: false, reason: 'The product is already booked for some of these dates' };
  }
  return { available: true };
}

/** Parses two YYYY-MM-DD strings (already validated). */
export const parsePeriod = (startDate, endDate) => ({
  start: parseDay(startDate),
  end: parseDay(endDate),
});

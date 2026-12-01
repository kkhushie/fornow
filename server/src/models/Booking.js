import mongoose from 'mongoose';
import { today } from '../utils/dates.js';

/**
 * Rental statuses (see the ubiquitous language):
 *  pending   – Rental Request submitted, waiting for the owner
 *  approved  – owner accepted; dates are held while the renter pays
 *  rejected  – owner declined
 *  confirmed – paid; this is now a Booking
 *  active    – product handed over, rental in progress
 *  completed – product returned and return recorded
 *  cancelled – cancelled by renter or owner
 * "Overdue" is not stored: it is an active rental whose end date has passed.
 */
export const BOOKING_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'confirmed',
  'active',
  'completed',
  'cancelled',
];

// Statuses that reserve the product's dates (used for availability checks).
export const BLOCKING_STATUSES = ['approved', 'confirmed', 'active'];

export const PAYMENT_STATUSES = [
  'unpaid',
  'successful',
  'failed',
  'refunded',
  'partially_refunded',
];

const timelineSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: '' },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    renter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Kept so the booking history still reads well if the listing is later deleted.
    productSnapshot: {
      title: { type: String, default: '' },
      image: { type: String, default: '' },
      city: { type: String, default: '' },
    },

    // Rental Period (both days inclusive) and Rental Duration
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    days: { type: Number, required: true, min: 1 },

    // Price snapshot taken when the request was made
    pricePerDay: { type: Number, required: true },
    rentalPrice: { type: Number, required: true },
    serviceFee: { type: Number, required: true },
    securityDeposit: { type: Number, required: true },
    rentalTotal: { type: Number, required: true },

    status: { type: String, enum: BOOKING_STATUSES, default: 'pending', index: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },

    message: { type: String, trim: true, maxlength: 1000, default: '' },
    ownerNote: { type: String, trim: true, maxlength: 1000, default: '' },
    cancelReason: { type: String, trim: true, maxlength: 500, default: '' },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    handedOverAt: { type: Date, default: null },
    // Return Tracking + Damage Report
    returnInfo: {
      returnedAt: { type: Date, default: null },
      condition: { type: String, enum: ['good', 'minor_damage', 'major_damage', null], default: null },
      damageNotes: { type: String, trim: true, maxlength: 1000, default: '' },
      depositDeduction: { type: Number, min: 0, default: 0 },
      lateDays: { type: Number, min: 0, default: 0 },
    },

    reviewed: { type: Boolean, default: false },
    timeline: { type: [timelineSchema], default: [] },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

bookingSchema.index({ product: 1, status: 1, startDate: 1, endDate: 1 });

bookingSchema.virtual('isOverdue').get(function isOverdue() {
  return this.status === 'active' && this.endDate < today();
});

bookingSchema.virtual('displayStatus').get(function displayStatus() {
  return this.isOverdue ? 'overdue' : this.status;
});

bookingSchema.set('toJSON', {
  virtuals: true,
  transform(_doc, ret) {
    delete ret.__v;
    delete ret.id;
    return ret;
  },
});

export const Booking = mongoose.model('Booking', bookingSchema);

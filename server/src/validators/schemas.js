import { z } from 'zod';
import mongoose from 'mongoose';
import { PRODUCT_CATEGORIES, PRODUCT_CONDITIONS, LISTING_STATUSES } from '../models/Product.js';
import { PAYMENT_METHODS } from '../models/Payment.js';
import { parseDay } from '../utils/dates.js';

// Form-data sends everything as strings; treat "" as "not provided".
const emptyToUndefined = (v) => (v === '' || v === null ? undefined : v);

const numBase = (min, max, label) =>
  z.coerce
    .number({ error: `${label} must be a number` })
    .refine(Number.isFinite, `${label} must be a number`)
    .refine((n) => n >= min, `${label} must be at least ${min}`)
    .refine((n) => n <= max, `${label} must be at most ${max}`);

const intBase = (min, max, label) =>
  numBase(min, max, label).refine(Number.isInteger, `${label} must be a whole number`);

// Required number / optional number (an empty form field counts as "not provided").
const num = (min, max, label) => z.preprocess(emptyToUndefined, numBase(min, max, label));
const optNum = (min, max, label) =>
  z.preprocess(emptyToUndefined, numBase(min, max, label).optional());
const int = (min, max, label) => z.preprocess(emptyToUndefined, intBase(min, max, label));
const optInt = (min, max, label) =>
  z.preprocess(emptyToUndefined, intBase(min, max, label).optional());

export const day = (label = 'Date') =>
  z
    .string({ error: `${label} is required` })
    .refine((v) => parseDay(v) !== null, `${label} must be a valid date (YYYY-MM-DD)`);

const optionalDay = (label) => z.preprocess(emptyToUndefined, day(label).optional());

const text = (min, max, label) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

const optionalText = (max, label) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters`).optional();

export const objectId = z
  .string()
  .refine((v) => mongoose.isValidObjectId(v), 'Invalid id');

/* ---------- Auth ---------- */

export const googleAuthSchema = z.object({
  // The Google ID token the "Sign in with Google" button hands back.
  credential: z.string({ error: 'Missing Google credential' }).min(20, 'Missing Google credential'),
});

export const updateProfileSchema = z.object({
  name: text(2, 60, 'Name').optional(),
  phone: optionalText(20, 'Phone'),
  city: optionalText(60, 'City'),
  bio: optionalText(500, 'Bio'),
});

/* ---------- Products ---------- */

const productFields = {
  title: text(3, 100, 'Title'),
  description: text(10, 3000, 'Description'),
  category: z.enum(PRODUCT_CATEGORIES, { error: 'Choose a valid category' }),
  condition: z.enum(PRODUCT_CONDITIONS, { error: 'Choose a valid condition' }),
  pricePerDay: num(1, 1000000, 'Price per day'),
  securityDeposit: optNum(0, 1000000, 'Security deposit'),
  city: optionalText(60, 'City'),
  area: optionalText(100, 'Area'),
  availableFrom: optionalDay('Available from'),
  availableTo: optionalDay('Available to'),
  minDays: optInt(1, 365, 'Minimum days'),
  maxDays: optInt(1, 365, 'Maximum days'),
  status: z.enum(LISTING_STATUSES).optional(),
};

const productRules = (schema) =>
  schema
    .refine((d) => !(d.minDays && d.maxDays) || d.minDays <= d.maxDays, {
      message: 'Minimum days cannot be more than maximum days',
      path: ['minDays'],
    })
    .refine((d) => !(d.availableFrom && d.availableTo) || d.availableFrom <= d.availableTo, {
      message: '"Available from" must be on or before "Available to"',
      path: ['availableTo'],
    });

export const createProductSchema = productRules(z.object(productFields));

export const updateProductSchema = productRules(
  z.object({
    title: productFields.title.optional(),
    description: productFields.description.optional(),
    category: productFields.category.optional(),
    condition: productFields.condition.optional(),
    pricePerDay: optNum(1, 1000000, 'Price per day'),
    securityDeposit: productFields.securityDeposit,
    city: productFields.city.optional(),
    area: productFields.area,
    availableFrom: productFields.availableFrom,
    availableTo: productFields.availableTo,
    minDays: productFields.minDays,
    maxDays: productFields.maxDays,
    status: productFields.status,
    // JSON array of existing image URLs to keep (sent with multipart edits)
    keepImages: z.string().optional(),
  })
);

export const listingStatusSchema = z.object({
  status: z.enum(LISTING_STATUSES, { error: 'Status must be active, inactive or unavailable' }),
});

export const productQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: z.preprocess(emptyToUndefined, z.enum(PRODUCT_CATEGORIES).optional()),
    city: z.string().trim().max(60).optional(),
    area: z.string().trim().max(100).optional(),
    minPrice: optNum(0, 1000000, 'Minimum price'),
    maxPrice: optNum(0, 1000000, 'Maximum price'),
    startDate: optionalDay('Start date'),
    endDate: optionalDay('End date'),
    sort: z
      .preprocess(
        emptyToUndefined,
        z.enum(['newest', 'price_asc', 'price_desc', 'rating']).optional()
      )
      .default('newest'),
    page: optInt(1, 10000, 'Page'),
    limit: optInt(1, 50, 'Limit'),
  })
  .refine((d) => Boolean(d.startDate) === Boolean(d.endDate), {
    message: 'Provide both start and end dates to filter by availability',
    path: ['endDate'],
  })
  .refine((d) => !(d.startDate && d.endDate) || d.startDate <= d.endDate, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  });

export const periodQuerySchema = z
  .object({ startDate: day('Start date'), endDate: day('End date') })
  .refine((d) => d.startDate <= d.endDate, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  });

/* ---------- Bookings ---------- */

export const createBookingSchema = z
  .object({
    productId: objectId,
    startDate: day('Start date'),
    endDate: day('End date'),
    message: optionalText(1000, 'Message'),
  })
  .refine((d) => d.startDate <= d.endDate, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  });

export const bookingListQuerySchema = z.object({
  as: z.enum(['renter', 'owner']).default('renter'),
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum(['pending', 'approved', 'rejected', 'confirmed', 'active', 'completed', 'cancelled', 'overdue'])
      .optional()
  ),
});

export const noteSchema = z.object({ note: optionalText(1000, 'Note') });
export const cancelSchema = z.object({ reason: optionalText(500, 'Reason') });

export const paySchema = z.object({
  method: z.enum(PAYMENT_METHODS, { error: 'Choose a valid payment method' }),
});

export const returnSchema = z.object({
  condition: z.enum(['good', 'minor_damage', 'major_damage'], {
    error: 'Choose the condition of the returned product',
  }),
  damageNotes: optionalText(1000, 'Damage notes'),
  depositDeduction: optNum(0, 1000000, 'Deposit deduction'),
});

/* ---------- Reviews ---------- */

export const reviewSchema = z.object({
  bookingId: objectId,
  rating: int(1, 5, 'Rating'),
  comment: optionalText(1000, 'Comment'),
});

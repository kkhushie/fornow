import { env } from '../config/env.js';
import { Product } from '../models/Product.js';
import { Booking, BLOCKING_STATUSES } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { fileUrl, removeUploads } from '../middleware/upload.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { parseDay, today, formatDay } from '../utils/dates.js';
import { checkAvailability, overlapFilter, parsePeriod } from '../utils/availability.js';
import { quoteRental } from '../utils/pricing.js';
import { notify } from '../utils/notify.js';

const OWNER_FIELDS = 'name city avatar isVerified createdAt';
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findOwnedProduct(id, user) {
  const product = await Product.findById(id);
  if (!product) throw ApiError.notFound('Listing not found');
  if (!product.owner.equals(user._id)) throw ApiError.forbidden('Only the owner can change this listing');
  return product;
}

/* GET /api/products — Search, Filter and Sort */
export const listProducts = asyncHandler(async (req, res) => {
  const { q, category, city, area, minPrice, maxPrice, startDate, endDate, sort } = req.valid.query;
  const page = req.valid.query.page ?? 1;
  const limit = req.valid.query.limit ?? 12;

  const and = [{ status: 'active' }];
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    and.push({ $or: [{ title: rx }, { description: rx }, { category: rx }, { 'location.area': rx }] });
  }
  if (category) and.push({ category });
  if (area) and.push({ 'location.area': new RegExp(escapeRegex(area), 'i') });
  if (city) {
    const rx = new RegExp(escapeRegex(city), 'i');
    and.push({ $or: [{ 'location.city': rx }, { 'location.area': rx }] });
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    const price = {};
    if (minPrice !== undefined) price.$gte = minPrice;
    if (maxPrice !== undefined) price.$lte = maxPrice;
    and.push({ pricePerDay: price });
  }
  if (startDate && endDate) {
    const { start, end } = parsePeriod(startDate, endDate);
    const bookedIds = await Booking.distinct('product', overlapFilter(start, end));
    if (bookedIds.length) and.push({ _id: { $nin: bookedIds } });
    and.push({ $or: [{ availableFrom: null }, { availableFrom: { $lte: start } }] });
    and.push({ $or: [{ availableTo: null }, { availableTo: { $gte: end } }] });
  }

  const sortMap = {
    newest: { createdAt: -1, _id: -1 },
    price_asc: { pricePerDay: 1, _id: 1 },
    price_desc: { pricePerDay: -1, _id: -1 },
    rating: { ratingAvg: -1, ratingCount: -1, _id: -1 },
  };

  const filter = { $and: and };
  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort(sortMap[sort] || sortMap.newest)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('owner', OWNER_FIELDS),
    Product.countDocuments(filter),
  ]);

  res.json({ success: true, items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

/* GET /api/products/mine */
export const myProducts = asyncHandler(async (req, res) => {
  const items = await Product.find({ owner: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, items });
});

/* GET /api/products/:id */
export const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('owner', OWNER_FIELDS);
  if (!product) throw ApiError.notFound('Listing not found');
  const isOwner = req.user && product.owner?._id.equals(req.user._id);
  if (product.status === 'inactive' && !isOwner) throw ApiError.notFound('Listing not found');

  const reviews = await Review.find({ product: product._id })
    .sort({ createdAt: -1 })
    .limit(20)
    .populate('reviewer', 'name avatar');

  res.json({ success: true, product, reviews, isOwner: Boolean(isOwner) });
});

/* GET /api/products/:id/booked-dates — reserved ranges, for the calendar */
export const bookedDates = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).select('_id');
  if (!product) throw ApiError.notFound('Listing not found');
  const bookings = await Booking.find({
    product: product._id,
    status: { $in: BLOCKING_STATUSES },
    endDate: { $gte: today() },
  })
    .select('startDate endDate')
    .sort({ startDate: 1 });
  res.json({
    success: true,
    ranges: bookings.map((b) => ({ startDate: formatDay(b.startDate), endDate: formatDay(b.endDate) })),
  });
});

/* GET /api/products/:id/availability?startDate&endDate — Availability Check + price quote */
export const availability = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Listing not found');
  const { start, end } = parsePeriod(req.valid.query.startDate, req.valid.query.endDate);
  const result = await checkAvailability(product, start, end);
  res.json({ success: true, ...result, quote: quoteRental(product, start, end) });
});

/* POST /api/products — create Product Listing (multipart, field "images") */
export const createProduct = asyncHandler(async (req, res) => {
  const d = req.valid.body;
  const product = await Product.create({
    owner: req.user._id,
    title: d.title,
    description: d.description,
    category: d.category,
    condition: d.condition,
    pricePerDay: d.pricePerDay,
    securityDeposit: d.securityDeposit ?? 0,
    location: { city: env.campusLocation, area: d.area || '' },
    availableFrom: d.availableFrom ? parseDay(d.availableFrom) : null,
    availableTo: d.availableTo ? parseDay(d.availableTo) : null,
    minDays: d.minDays ?? 1,
    maxDays: d.maxDays ?? 30,
    status: d.status || 'active',
    images: (req.files || []).map(fileUrl),
  });
  res.status(201).json({ success: true, product });
});

/* PUT /api/products/:id — edit listing (multipart) */
export const updateProduct = asyncHandler(async (req, res) => {
  const product = await findOwnedProduct(req.params.id, req.user);
  const d = req.valid.body;
  const raw = req.body || {};

  for (const key of ['title', 'description', 'category', 'condition', 'pricePerDay', 'securityDeposit', 'minDays', 'maxDays', 'status']) {
    if (d[key] !== undefined) product[key] = d[key];
  }
  product.location.city = env.campusLocation;
  if (d.area !== undefined) product.location.area = d.area;
  // An empty date field clears that end of the availability window.
  if ('availableFrom' in raw) product.availableFrom = d.availableFrom ? parseDay(d.availableFrom) : null;
  if ('availableTo' in raw) product.availableTo = d.availableTo ? parseDay(d.availableTo) : null;

  if (product.minDays > product.maxDays) {
    throw ApiError.badRequest('Minimum days cannot be more than maximum days');
  }
  if (product.availableFrom && product.availableTo && product.availableFrom > product.availableTo) {
    throw ApiError.badRequest('"Available from" must be on or before "Available to"');
  }

  // Images: keep the ones listed in keepImages (if sent), then append new uploads.
  let removed = [];
  if (d.keepImages !== undefined) {
    let keep;
    try {
      keep = JSON.parse(d.keepImages);
    } catch {
      throw ApiError.badRequest('keepImages must be a JSON array');
    }
    if (!Array.isArray(keep)) throw ApiError.badRequest('keepImages must be a JSON array');
    const keepSet = new Set(keep);
    removed = product.images.filter((img) => !keepSet.has(img));
    product.images = product.images.filter((img) => keepSet.has(img));
  }
  const added = (req.files || []).map(fileUrl);
  if (product.images.length + added.length > 6) {
    throw ApiError.badRequest('A listing can have at most 6 images');
  }
  product.images.push(...added);

  await product.save();
  removeUploads(removed);
  await product.populate('owner', OWNER_FIELDS);
  res.json({ success: true, product });
});

/* PATCH /api/products/:id/status */
export const updateStatus = asyncHandler(async (req, res) => {
  const product = await findOwnedProduct(req.params.id, req.user);
  product.status = req.valid.body.status;
  await product.save();
  res.json({ success: true, product });
});

/* DELETE /api/products/:id */
export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await findOwnedProduct(req.params.id, req.user);

  const ongoing = await Booking.exists({ product: product._id, status: { $in: BLOCKING_STATUSES } });
  if (ongoing) {
    throw ApiError.conflict(
      'This listing has approved, confirmed or active rentals. Mark it inactive instead, or finish those rentals first.'
    );
  }

  // Close any open rental requests and tell the renters.
  const pending = await Booking.find({ product: product._id, status: 'pending' });
  for (const booking of pending) {
    booking.status = 'cancelled';
    booking.cancelledBy = req.user._id;
    booking.cancelReason = 'The owner removed this listing';
    booking.timeline.push({ status: 'cancelled', by: req.user._id, note: booking.cancelReason });
    await booking.save();
    await notify(
      booking.renter,
      'booking_cancelled',
      `Your request for "${product.title}" was cancelled because the listing was removed.`,
      `/bookings/${booking._id}`
    );
  }

  await product.deleteOne();
  removeUploads(product.images);
  res.json({ success: true, message: 'Listing deleted' });
});

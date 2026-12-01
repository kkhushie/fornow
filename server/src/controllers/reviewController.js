import { Review } from '../models/Review.js';
import { Booking } from '../models/Booking.js';
import { Product } from '../models/Product.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { notify } from '../utils/notify.js';

async function refreshProductRating(productId) {
  const ratings = await Review.find({ product: productId }).select('rating').lean();
  const count = ratings.length;
  const total = ratings.reduce((sum, r) => sum + r.rating, 0);
  await Product.updateOne(
    { _id: productId },
    { $set: { ratingAvg: count ? Math.round((total / count) * 10) / 10 : 0, ratingCount: count } }
  );
}

/* POST /api/reviews — only the renter, only after a completed rental, once per booking */
export const createReview = asyncHandler(async (req, res) => {
  const { bookingId, rating, comment } = req.valid.body;
  const booking = await Booking.findById(bookingId);
  if (!booking || !booking.renter.equals(req.user._id)) {
    throw ApiError.notFound('Booking not found');
  }
  if (booking.status !== 'completed') {
    throw ApiError.conflict('You can review a product after the rental is completed');
  }
  if (booking.reviewed) throw ApiError.conflict('You have already reviewed this rental');

  const product = await Product.exists({ _id: booking.product });
  if (!product) throw ApiError.conflict('This listing no longer exists');

  const review = await Review.create({
    product: booking.product,
    booking: booking._id,
    reviewer: req.user._id,
    rating,
    comment: comment || '',
  });
  booking.reviewed = true;
  await booking.save();
  await refreshProductRating(booking.product);

  await notify(
    booking.owner,
    'review_received',
    `${req.user.name} rated "${booking.productSnapshot?.title || 'your product'}" ${rating}/5.`,
    `/products/${booking.product}`
  );

  await review.populate('reviewer', 'name avatar');
  res.status(201).json({ success: true, review });
});

/* GET /api/reviews/product/:id */
export const productReviews = asyncHandler(async (req, res) => {
  const items = await Review.find({ product: req.params.id })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('reviewer', 'name avatar');
  res.json({ success: true, items });
});

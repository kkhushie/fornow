import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { validateId } from '../middleware/objectId.js';
import { upload } from '../middleware/upload.js';
import * as S from '../validators/schemas.js';
import * as auth from '../controllers/authController.js';
import * as products from '../controllers/productController.js';
import * as bookings from '../controllers/bookingController.js';
import * as reviews from '../controllers/reviewController.js';
import * as notifications from '../controllers/notificationController.js';
import * as payments from '../controllers/paymentController.js';
import { env } from '../config/env.js';

const router = Router();
const id = validateId('id');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 10000 : 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in a few minutes.' },
});

router.get('/health', (_req, res) => res.json({ success: true, status: 'ok' }));

/* Auth & users */
router.post('/auth/google', authLimiter, validate(S.googleAuthSchema), auth.googleLogin);
router.get('/auth/me', protect, auth.me);
router.put('/auth/me', protect, upload.single('avatar'), validate(S.updateProfileSchema), auth.updateProfile);
router.get('/users/:id', protect, id, auth.publicProfile);

// Test-only bypass for Google sign-in, so the test suite can authenticate
// without ever talking to Google. Mounted only under NODE_ENV=test — it does
// not exist in dev or production builds.
if (env.isTest) {
  router.post('/auth/dev-login', auth.devLogin);
}

/* Products & listings — campus-only (no outsider browsing) */
router.get('/products', protect, validate(S.productQuerySchema, 'query'), products.listProducts);
router.get('/products/mine', protect, products.myProducts);
router.get('/products/:id', protect, id, products.getProduct);
router.get('/products/:id/booked-dates', protect, id, products.bookedDates);
router.get('/products/:id/availability', protect, id, validate(S.periodQuerySchema, 'query'), products.availability);
router.post('/products', protect, upload.array('images', 6), validate(S.createProductSchema), products.createProduct);
router.put('/products/:id', protect, id, upload.array('images', 6), validate(S.updateProductSchema), products.updateProduct);
router.patch('/products/:id/status', protect, id, validate(S.listingStatusSchema), products.updateStatus);
router.delete('/products/:id', protect, id, products.deleteProduct);

/* Rental requests & bookings */
router.post('/bookings', protect, validate(S.createBookingSchema), bookings.createBooking);
router.get('/bookings', protect, validate(S.bookingListQuerySchema, 'query'), bookings.listBookings);
router.get('/bookings/:id', protect, id, bookings.getBooking);
router.patch('/bookings/:id/approve', protect, id, validate(S.noteSchema), bookings.approveBooking);
router.patch('/bookings/:id/reject', protect, id, validate(S.noteSchema), bookings.rejectBooking);
router.patch('/bookings/:id/cancel', protect, id, validate(S.cancelSchema), bookings.cancelBooking);
router.post('/bookings/:id/pay', protect, id, validate(S.paySchema), bookings.payBooking);
router.patch('/bookings/:id/handover', protect, id, bookings.handoverBooking);
router.patch('/bookings/:id/return', protect, id, validate(S.returnSchema), bookings.returnBooking);

/* Payments */
router.get('/payments', protect, payments.myPayments);

/* Reviews */
router.post('/reviews', protect, validate(S.reviewSchema), reviews.createReview);
router.get('/reviews/product/:id', protect, id, reviews.productReviews);

/* Notifications */
router.get('/notifications', protect, notifications.listNotifications);
router.get('/notifications/unread-count', protect, notifications.unreadCount);
router.patch('/notifications/read-all', protect, notifications.markAllRead);
router.patch('/notifications/:id/read', protect, id, notifications.markRead);

export default router;

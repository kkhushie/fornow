import { Payment } from '../models/Payment.js';
import { asyncHandler } from '../utils/ApiError.js';

/* GET /api/payments — the current user's charges and refunds */
export const myPayments = asyncHandler(async (req, res) => {
  const items = await Payment.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(200)
    .populate('booking', 'productSnapshot startDate endDate status');
  res.json({ success: true, items });
});

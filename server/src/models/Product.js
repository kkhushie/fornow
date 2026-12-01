import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = [
  'electronics',
  'cameras',
  'furniture',
  'tools',
  'sports',
  'vehicles',
  'events',
  'travel',
  'books',
  'other',
];

export const PRODUCT_CONDITIONS = ['new', 'like_new', 'good', 'fair'];

// Listing Status: the current state of a product listing.
export const LISTING_STATUSES = ['active', 'inactive', 'unavailable'];

/**
 * Product + Product Listing. A product is the physical item; the listing fields
 * (title, price, status, location...) are the information the owner publishes.
 */
const productSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 3000 },
    category: { type: String, enum: PRODUCT_CATEGORIES, required: true, index: true },
    condition: { type: String, enum: PRODUCT_CONDITIONS, required: true },
    images: {
      type: [String],
      default: [],
      validate: [(v) => v.length <= 6, 'A listing can have at most 6 images'],
    },
    pricePerDay: { type: Number, required: true, min: 1, max: 1000000 },
    securityDeposit: { type: Number, default: 0, min: 0, max: 1000000 },
    location: {
      city: { type: String, required: true, trim: true, maxlength: 60, default: 'DAIICT' },
      area: { type: String, trim: true, maxlength: 100, default: '' },
    },
    // Optional window in which the owner offers the product.
    availableFrom: { type: Date, default: null },
    availableTo: { type: Date, default: null },
    minDays: { type: Number, default: 1, min: 1, max: 365 },
    maxDays: { type: Number, default: 30, min: 1, max: 365 },
    status: { type: String, enum: LISTING_STATUSES, default: 'active', index: true },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.index({ 'location.city': 1, status: 1 });

productSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

export const Product = mongoose.model('Product', productSchema);

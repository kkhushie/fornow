/**
 * Fills the database with demo users and listings.
 * Run: npm run seed   (WARNING: clears existing forNow data)
 */
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';
import { Product } from './models/Product.js';
import { Booking } from './models/Booking.js';
import { Payment } from './models/Payment.js';
import { Review } from './models/Review.js';
import { Notification } from './models/Notification.js';

const listings = [
  {
    title: 'Canon EOS 200D DSLR with 18-55mm Lens',
    category: 'cameras',
    condition: 'like_new',
    images: [
      'https://images.unsplash.com/photo-1495707902641-75cac588d2e9?auto=format&fit=crop&w=1000&q=80'
    ],
    pricePerDay: 650,
    securityDeposit: 5000,
    location: { campus: 'DAIICT', landmark: 'Boys Hostel' }
  },
  {
    title: 'Epson Full HD Projector',
    category: 'electronics',
    condition: 'good',
    images: [
      'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1000&q=80'
    ],
    pricePerDay: 300,
    securityDeposit: 2500,
    location: { campus: 'DAIICT', landmark: 'CEP' }
  },
  {
    title: 'Decathlon Hybrid Bicycle',
    category: 'sports',
    condition: 'good',
    images: [
      'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1000&q=80'
    ],
    pricePerDay: 100,
    securityDeposit: 1500,
    location: { campus: 'DAIICT', landmark: 'SAC' }
  },
  {
    title: 'Bosch Drill Machine Kit',
    category: 'tools',
    condition: 'like_new',
    images: [
      'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=1000&q=80'
    ],
    pricePerDay: 100,
    securityDeposit: 1200,
    location: { campus: 'DAIICT', landmark: 'Academic Block' }
  },
  {
    title: '4-Person Camping Tent',
    category: 'travel',
    condition: 'good',
    images: [
      'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=1000&q=80'
    ],
    pricePerDay: 200,
    securityDeposit: 1500,
    location: { campus: 'DAIICT', landmark: 'Main Gate' }
  },
  {
    title: 'Study Table with Chair',
    category: 'furniture',
    condition: 'good',
    images: [
      'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1000&q=80'
    ],
    pricePerDay: 100,
    securityDeposit: 1000,
    location: { campus: 'DAIICT', landmark: 'Boys Hostel' }
  },
  {
    title: 'JBL PartyBox Speaker',
    category: 'electronics',
    condition: 'like_new',
    images: [
      'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=1000&q=80'
    ],
    pricePerDay: 500,
    securityDeposit: 4000,
    location: { campus: 'DAIICT', landmark: 'OAT' }
  },
  {
    title: 'Kindle Paperwhite',
    category: 'books',
    condition: 'like_new',
    images: [
      'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=1000&q=80'
    ],
    pricePerDay: 80,
    securityDeposit: 2000,
    location: { campus: 'DAIICT', landmark: 'Library' }
  }
];
async function seed() {
  await connectDB(env.mongoUri);
  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
    Review.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  // These two just own the demo listings below so Browse/Home have content
  // to show — they have no real Google account, so nobody can sign in as
  // them. Sign in with your own campus Google account to act as a renter or
  // owner yourself.
  const [owner, renter] = await User.create([
    {
      name: 'Priya Owner',
      email: 'seed-owner@dau.ac.in',
      googleId: 'seed-owner',
      city: 'DAIICT',
      bio: 'I rent out my gadgets on campus when I am not using them.',
    },
    { name: 'Rahul Renter', email: 'seed-renter@dau.ac.in', googleId: 'seed-renter', city: 'DAIICT' },
  ]);

  await Product.create(
    listings.map((item, i) => ({
      owner: i % 3 === 2 ? renter._id : owner._id,
      title: item.title,
      category: item.category,
      condition: item.condition,
      images: item.images || [],
      pricePerDay: item.pricePerDay,
      securityDeposit: item.securityDeposit,
      description:
        item.description ||
        `${item.title} available for rent on the DAIICT campus (pickup near ${item.location?.landmark || item.location?.area || 'campus'}).`,
      location: {
        city: item.location?.city || item.location?.campus || env.campusLocation,
        area: item.location?.area || item.location?.landmark || '',
      },
      minDays: 1,
      maxDays: 30,
    }))
  );

  console.log('Seed complete — demo DAIICT listings are owned by seed-owner@dau.ac.in / seed-renter@dau.ac.in.');
  console.log('Sign in yourself with your own @dau.ac.in Google account to browse, rent, or list.');
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});

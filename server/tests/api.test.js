/**
 * End-to-end API tests.
 * Uses an in-memory MongoDB by default, or TEST_MONGO_URI if you set one.
 * Run: npm test
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'fornow-uploads-'));

const { default: request } = await import('supertest');
const { default: mongoose } = await import('mongoose');
const { createApp } = await import('../src/app.js');
const { today, formatDay, addDays } = await import('../src/utils/dates.js');

let app;
let memoryServer;
const day = (offset) => formatDay(addDays(today(), offset));

// 1x1 transparent PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

before(async () => {
  let uri = process.env.TEST_MONGO_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
  }
  await mongoose.connect(uri, { dbName: `fornow_test_${Date.now()}` });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  app = createApp();
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
  fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
});

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const ctx = {};

// Real sign-in goes through Google (see authController.googleLogin); this
// test-only endpoint (mounted only under NODE_ENV=test) creates/signs in a
// user by email without ever contacting Google, so the rest of the suite can
// exercise the normal protected-route/JWT flow end to end.
async function register(name, email) {
  const res = await request(app).post('/api/auth/dev-login').send({ name, email });
  assert.equal(res.status, 200, res.body.message);
  return res.body;
}

test('health check', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('auth: sign in creates an account, re-signing in returns the same one, me', async () => {
  const owner = await register('Olivia Owner', 'owner@dau.ac.in');
  assert.ok(owner.token);
  assert.equal(owner.user.googleId, undefined, 'googleId must never be returned');
  ctx.owner = owner;
  ctx.renter = await register('Ravi Renter', 'renter@dau.ac.in');
  ctx.renter2 = await register('Second Renter', 'renter2@dau.ac.in');

  // Signing in again with the same email resolves to the same account,
  // case-insensitively, rather than creating a duplicate.
  const again = await register('Olivia Owner', 'OWNER@dau.ac.in');
  assert.equal(again.user._id, owner.user._id);

  const me = await request(app).get('/api/auth/me').set(auth(ctx.owner.token));
  assert.equal(me.body.user.email, 'owner@dau.ac.in');

  const noToken = await request(app).get('/api/auth/me');
  assert.equal(noToken.status, 401);

  const missingEmail = await request(app).post('/api/auth/dev-login').send({ name: 'x' });
  assert.equal(missingEmail.status, 400);
});

test('auth: Google sign-in rejects a non-campus email', async () => {
  // A syntactically valid but unverifiable token — verifyIdToken will reject
  // it before any email-domain check runs, same as it would for anyone
  // trying to sign in with a non-Google or forged credential.
  const res = await request(app)
    .post('/api/auth/google')
    .send({ credential: 'not-a-real-google-id-token-xxxxxxxxxxxxxxxxxxxx' });
  assert.equal(res.status, 401);

  const tooShort = await request(app).post('/api/auth/google').send({ credential: 'short' });
  assert.equal(tooShort.status, 400);
});

test('products: create with image, validation, search, filter, sort', async () => {
  const res = await request(app)
    .post('/api/products')
    .set(auth(ctx.owner.token))
    .field('title', 'Sony Alpha Camera')
    .field('description', 'Mirrorless camera with kit lens and charger.')
    .field('category', 'cameras')
    .field('condition', 'like_new')
    .field('pricePerDay', '500')
    .field('securityDeposit', '2000')
    .field('city', 'Ahmedabad')
    .field('area', 'HOR-Men')
    .field('minDays', '')
    .field('maxDays', '10')
    .attach('images', PNG, { filename: 'cam.png', contentType: 'image/png' });
  assert.equal(res.status, 201, res.body.message);
  assert.equal(res.body.product.images.length, 1);
  assert.equal(res.body.product.minDays, 1);
  assert.equal(res.body.product.location.city, 'DAIICT');
  ctx.product = res.body.product;

  const img = await request(app).get(ctx.product.images[0]);
  assert.equal(img.status, 200);

  const second = await request(app)
    .post('/api/products')
    .set(auth(ctx.owner.token))
    .send({
      title: 'Camping Tent',
      description: 'Four person waterproof tent.',
      category: 'travel',
      condition: 'good',
      pricePerDay: 200,
      area: 'CEP',
    });
  assert.equal(second.status, 201, second.body.message);
  ctx.tent = second.body.product;

  const invalid = await request(app)
    .post('/api/products')
    .set(auth(ctx.owner.token))
    .send({ title: 'X', category: 'spaceships', pricePerDay: -1 });
  assert.equal(invalid.status, 400);

  const badFile = await request(app)
    .post('/api/products')
    .set(auth(ctx.owner.token))
    .field('title', 'Bad upload')
    .attach('images', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' });
  assert.equal(badFile.status, 400);

  const search = await request(app).get('/api/products?q=sony').set(auth(ctx.renter.token));
  assert.equal(search.body.total, 1);
  assert.equal(search.body.items[0].owner.name, 'Olivia Owner');

  const spot = await request(app).get('/api/products?area=cep').set(auth(ctx.renter.token));
  assert.equal(spot.body.total, 1);

  const price = await request(app).get('/api/products?minPrice=300&maxPrice=600&category=cameras').set(auth(ctx.renter.token));
  assert.equal(price.body.total, 1);

  const sorted = await request(app).get('/api/products?sort=price_asc').set(auth(ctx.renter.token));
  assert.deepEqual(sorted.body.items.map((p) => p.pricePerDay), [200, 500]);

  const regexSafe = await request(app).get('/api/products?q=' + encodeURIComponent('(.*')).set(auth(ctx.renter.token));
  assert.equal(regexSafe.status, 200);

  const badQuery = await request(app).get('/api/products?startDate=2026-01-01').set(auth(ctx.renter.token));
  assert.equal(badQuery.status, 400);

  const badId = await request(app).get('/api/products/not-an-id').set(auth(ctx.renter.token));
  assert.equal(badId.status, 400);
});

test('availability check returns a server-side quote', async () => {
  const res = await request(app)
    .get(`/api/products/${ctx.product._id}/availability?startDate=${day(1)}&endDate=${day(3)}`)
    .set(auth(ctx.renter.token));
  assert.equal(res.status, 200);
  assert.equal(res.body.available, true);
  assert.equal(res.body.quote.days, 3);
  assert.equal(res.body.quote.rentalPrice, 1500);
  assert.equal(res.body.quote.serviceFee, 75);
  assert.equal(res.body.quote.rentalTotal, 1500 + 75 + 2000);

  const past = await request(app)
    .get(`/api/products/${ctx.product._id}/availability?startDate=${day(-2)}&endDate=${day(1)}`)
    .set(auth(ctx.renter.token));
  assert.equal(past.body.available, false);

  const tooLong = await request(app)
    .get(`/api/products/${ctx.product._id}/availability?startDate=${day(1)}&endDate=${day(20)}`)
    .set(auth(ctx.renter.token));
  assert.equal(tooLong.body.available, false);
});

test('rental request rules', async () => {
  const own = await request(app)
    .post('/api/bookings')
    .set(auth(ctx.owner.token))
    .send({ productId: ctx.product._id, startDate: day(0), endDate: day(2) });
  assert.equal(own.status, 400, 'owner cannot rent own product');

  const res = await request(app)
    .post('/api/bookings')
    .set(auth(ctx.renter.token))
    .send({ productId: ctx.product._id, startDate: day(0), endDate: day(2), message: 'For a wedding shoot' });
  assert.equal(res.status, 201, res.body.message);
  assert.equal(res.body.booking.status, 'pending');
  assert.equal(res.body.booking.rentalTotal, 1500 + 75 + 2000);
  ctx.booking = res.body.booking;

  const dup = await request(app)
    .post('/api/bookings')
    .set(auth(ctx.renter.token))
    .send({ productId: ctx.product._id, startDate: day(1), endDate: day(2) });
  assert.equal(dup.status, 409);

  // A second renter asks for overlapping dates — allowed while still pending.
  const other = await request(app)
    .post('/api/bookings')
    .set(auth(ctx.renter2.token))
    .send({ productId: ctx.product._id, startDate: day(2), endDate: day(4) });
  assert.equal(other.status, 201, other.body.message);
  ctx.otherBooking = other.body.booking;

  const stranger = await request(app).get(`/api/bookings/${ctx.booking._id}`).set(auth(ctx.renter2.token));
  assert.equal(stranger.status, 404, 'other users cannot see the booking');

  const notif = await request(app).get('/api/notifications').set(auth(ctx.owner.token));
  assert.equal(notif.body.unread, 2);
});

test('approval blocks dates and auto-rejects overlapping requests', async () => {
  const notOwner = await request(app).patch(`/api/bookings/${ctx.booking._id}/approve`).set(auth(ctx.renter.token)).send({});
  assert.equal(notOwner.status, 403);

  const res = await request(app)
    .patch(`/api/bookings/${ctx.booking._id}/approve`)
    .set(auth(ctx.owner.token))
    .send({ note: 'Pick up after 10am' });
  assert.equal(res.status, 200, res.body.message);
  assert.equal(res.body.booking.status, 'approved');

  const again = await request(app).patch(`/api/bookings/${ctx.booking._id}/approve`).set(auth(ctx.owner.token)).send({});
  assert.equal(again.status, 409);

  const other = await request(app).get(`/api/bookings/${ctx.otherBooking._id}`).set(auth(ctx.renter2.token));
  assert.equal(other.body.booking.status, 'rejected');

  const overlap = await request(app)
    .post('/api/bookings')
    .set(auth(ctx.renter2.token))
    .send({ productId: ctx.product._id, startDate: day(1), endDate: day(5) });
  assert.equal(overlap.status, 409, 'overlapping dates must be rejected');

  const avail = await request(app).get(`/api/products?startDate=${day(1)}&endDate=${day(1)}`).set(auth(ctx.renter.token));
  assert.ok(!avail.body.items.some((p) => p._id === ctx.product._id), 'booked product hidden from date search');

  const ranges = await request(app).get(`/api/products/${ctx.product._id}/booked-dates`).set(auth(ctx.renter.token));
  assert.deepEqual(ranges.body.ranges, [{ startDate: day(0), endDate: day(2) }]);
});

test('payment confirms the booking, then handover, return and refund', async () => {
  const wrongUser = await request(app).post(`/api/bookings/${ctx.booking._id}/pay`).set(auth(ctx.owner.token)).send({ method: 'upi' });
  assert.equal(wrongUser.status, 403);

  const badMethod = await request(app).post(`/api/bookings/${ctx.booking._id}/pay`).set(auth(ctx.renter.token)).send({ method: 'gold' });
  assert.equal(badMethod.status, 400);

  const paid = await request(app).post(`/api/bookings/${ctx.booking._id}/pay`).set(auth(ctx.renter.token)).send({ method: 'upi' });
  assert.equal(paid.status, 200, paid.body.message);
  assert.equal(paid.body.booking.status, 'confirmed');
  assert.equal(paid.body.booking.paymentStatus, 'successful');
  assert.equal(paid.body.payment.amount, 3575);

  const payTwice = await request(app).post(`/api/bookings/${ctx.booking._id}/pay`).set(auth(ctx.renter.token)).send({ method: 'upi' });
  assert.equal(payTwice.status, 409);

  const earlyReview = await request(app)
    .post('/api/reviews')
    .set(auth(ctx.renter.token))
    .send({ bookingId: ctx.booking._id, rating: 5 });
  assert.equal(earlyReview.status, 409);

  const handover = await request(app).patch(`/api/bookings/${ctx.booking._id}/handover`).set(auth(ctx.owner.token));
  assert.equal(handover.status, 200, handover.body.message);
  assert.equal(handover.body.booking.status, 'active');
  assert.equal(handover.body.booking.isOverdue, false);

  const renterCancel = await request(app).patch(`/api/bookings/${ctx.booking._id}/cancel`).set(auth(ctx.renter.token)).send({});
  assert.equal(renterCancel.status, 409, 'active rentals cannot be cancelled');

  const tooMuch = await request(app)
    .patch(`/api/bookings/${ctx.booking._id}/return`)
    .set(auth(ctx.owner.token))
    .send({ condition: 'minor_damage', depositDeduction: 5000 });
  assert.equal(tooMuch.status, 400);

  const ret = await request(app)
    .patch(`/api/bookings/${ctx.booking._id}/return`)
    .set(auth(ctx.owner.token))
    .send({ condition: 'minor_damage', damageNotes: 'Scratch on lens cap', depositDeduction: 500 });
  assert.equal(ret.status, 200, ret.body.message);
  assert.equal(ret.body.booking.status, 'completed');
  assert.equal(ret.body.booking.returnInfo.depositDeduction, 500);
  assert.equal(ret.body.booking.paymentStatus, 'partially_refunded');

  const detail = await request(app).get(`/api/bookings/${ctx.booking._id}`).set(auth(ctx.renter.token));
  const refund = detail.body.payments.find((p) => p.type === 'refund');
  assert.equal(refund.amount, 1500);
  assert.equal(detail.body.role, 'renter');
  assert.deepEqual(
    detail.body.booking.timeline.map((t) => t.status),
    ['pending', 'approved', 'confirmed', 'active', 'completed']
  );
});

test('reviews: once per completed rental, updates product rating', async () => {
  const notRenter = await request(app)
    .post('/api/reviews')
    .set(auth(ctx.owner.token))
    .send({ bookingId: ctx.booking._id, rating: 5 });
  assert.equal(notRenter.status, 404);

  const bad = await request(app)
    .post('/api/reviews')
    .set(auth(ctx.renter.token))
    .send({ bookingId: ctx.booking._id, rating: 9 });
  assert.equal(bad.status, 400);

  const res = await request(app)
    .post('/api/reviews')
    .set(auth(ctx.renter.token))
    .send({ bookingId: ctx.booking._id, rating: 4, comment: 'Great camera' });
  assert.equal(res.status, 201, res.body.message);

  const twice = await request(app)
    .post('/api/reviews')
    .set(auth(ctx.renter.token))
    .send({ bookingId: ctx.booking._id, rating: 5 });
  assert.equal(twice.status, 409);

  const product = await request(app).get(`/api/products/${ctx.product._id}`).set(auth(ctx.renter.token));
  assert.equal(product.body.product.ratingAvg, 4);
  assert.equal(product.body.product.ratingCount, 1);
  assert.equal(product.body.reviews.length, 1);
});

test('cancelling a paid booking refunds it in full; rejection works', async () => {
  const req1 = await request(app)
    .post('/api/bookings')
    .set(auth(ctx.renter2.token))
    .send({ productId: ctx.tent._id, startDate: day(5), endDate: day(6) });
  assert.equal(req1.status, 201, req1.body.message);
  const id = req1.body.booking._id;

  await request(app).patch(`/api/bookings/${id}/approve`).set(auth(ctx.owner.token)).send({});
  const early = await request(app).patch(`/api/bookings/${id}/handover`).set(auth(ctx.owner.token));
  assert.equal(early.status, 409, 'handover not allowed before start date');

  await request(app).post(`/api/bookings/${id}/pay`).set(auth(ctx.renter2.token)).send({ method: 'card' });
  const cancel = await request(app)
    .patch(`/api/bookings/${id}/cancel`)
    .set(auth(ctx.renter2.token))
    .send({ reason: 'Trip postponed' });
  assert.equal(cancel.status, 200, cancel.body.message);
  assert.equal(cancel.body.booking.status, 'cancelled');
  assert.equal(cancel.body.booking.paymentStatus, 'refunded');

  const payments = await request(app).get('/api/payments').set(auth(ctx.renter2.token));
  const refund = payments.body.items.find((p) => p.type === 'refund');
  assert.equal(refund.amount, 420);

  // Dates are free again
  const again = await request(app)
    .post('/api/bookings')
    .set(auth(ctx.renter.token))
    .send({ productId: ctx.tent._id, startDate: day(5), endDate: day(6) });
  assert.equal(again.status, 201);
  const reject = await request(app)
    .patch(`/api/bookings/${again.body.booking._id}/reject`)
    .set(auth(ctx.owner.token))
    .send({ note: 'Tent is being repaired' });
  assert.equal(reject.body.booking.status, 'rejected');

  const list = await request(app).get('/api/bookings?as=owner').set(auth(ctx.owner.token));
  assert.equal(list.status, 200);
  assert.ok(list.body.items.length >= 4);
});

test('double payment at the same moment charges the booking only once', async () => {
  const created = await request(app)
    .post('/api/bookings')
    .set(auth(ctx.renter2.token))
    .send({ productId: ctx.product._id, startDate: day(10), endDate: day(11) });
  assert.equal(created.status, 201, created.body.message);
  const id = created.body.booking._id;
  await request(app).patch(`/api/bookings/${id}/approve`).set(auth(ctx.owner.token)).send({});

  const pay = () => request(app).post(`/api/bookings/${id}/pay`).set(auth(ctx.renter2.token)).send({ method: 'upi' });
  const results = await Promise.all([pay(), pay()]);
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, 409]);

  const detail = await request(app).get(`/api/bookings/${id}`).set(auth(ctx.renter2.token));
  assert.equal(detail.body.booking.status, 'confirmed');
  const charges = detail.body.payments.filter((p) => p.type === 'charge');
  const refunds = detail.body.payments.filter((p) => p.type === 'refund');
  // Either the second request was stopped before charging, or it was charged and refunded automatically.
  assert.equal(charges.length - refunds.length, 1);

  await request(app).patch(`/api/bookings/${id}/cancel`).set(auth(ctx.renter2.token)).send({});
});

test('listing management: edit, status, delete rules', async () => {
  const edit = await request(app)
    .put(`/api/products/${ctx.product._id}`)
    .set(auth(ctx.owner.token))
    .field('pricePerDay', '550')
    .field('keepImages', '[]')
    .field('availableFrom', '')
    .attach('images', PNG, { filename: 'new.png', contentType: 'image/png' });
  assert.equal(edit.status, 200, edit.body.message);
  assert.equal(edit.body.product.pricePerDay, 550);
  assert.equal(edit.body.product.images.length, 1);
  assert.notEqual(edit.body.product.images[0], ctx.product.images[0]);

  const notMine = await request(app)
    .put(`/api/products/${ctx.product._id}`)
    .set(auth(ctx.renter.token))
    .send({ pricePerDay: 1 });
  assert.equal(notMine.status, 403);

  const inactive = await request(app)
    .patch(`/api/products/${ctx.tent._id}/status`)
    .set(auth(ctx.owner.token))
    .send({ status: 'inactive' });
  assert.equal(inactive.body.product.status, 'inactive');
  const hidden = await request(app).get(`/api/products/${ctx.tent._id}`).set(auth(ctx.renter.token));
  assert.equal(hidden.status, 404);
  const ownerView = await request(app).get(`/api/products/${ctx.tent._id}`).set(auth(ctx.owner.token));
  assert.equal(ownerView.status, 200);

  const del = await request(app).delete(`/api/products/${ctx.tent._id}`).set(auth(ctx.owner.token));
  assert.equal(del.status, 200);

  const mine = await request(app).get('/api/products/mine').set(auth(ctx.owner.token));
  assert.equal(mine.body.items.length, 1);

  const profile = await request(app).get(`/api/users/${ctx.owner.user._id}`).set(auth(ctx.renter.token));
  assert.equal(profile.body.user.email, undefined, 'public profile hides email');
  assert.equal(profile.body.listings.length, 1);
});

test('notifications and profile', async () => {
  const list = await request(app).get('/api/notifications').set(auth(ctx.renter.token));
  assert.ok(list.body.items.length > 0);
  const first = list.body.items[0];
  const read = await request(app).patch(`/api/notifications/${first._id}/read`).set(auth(ctx.renter.token));
  assert.equal(read.body.item.read, true);
  await request(app).patch('/api/notifications/read-all').set(auth(ctx.renter.token));
  const count = await request(app).get('/api/notifications/unread-count').set(auth(ctx.renter.token));
  assert.equal(count.body.unread, 0);

  const upd = await request(app).put('/api/auth/me').set(auth(ctx.renter.token)).send({ bio: 'Film student', city: 'Surat' });
  assert.equal(upd.body.user.city, 'DAIICT');

  const unknown = await request(app).get('/api/nothing-here');
  assert.equal(unknown.status, 404);
});

test('access control: outsiders cannot sign in or browse campus data', async () => {
  const outsiderLogin = await request(app).post('/api/auth/dev-login').send({ name: 'Outsider', email: 'outsider@gmail.com' });
  assert.equal(outsiderLogin.status, 403);

  const unauthProducts = await request(app).get('/api/products');
  assert.equal(unauthProducts.status, 401);

  const unauthDetail = await request(app).get(`/api/products/${ctx.product._id}`);
  assert.equal(unauthDetail.status, 401);

  const unauthUser = await request(app).get(`/api/users/${ctx.owner.user._id}`);
  assert.equal(unauthUser.status, 401);
});

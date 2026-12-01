/**
 * Unit tests for the pure business rules. No database, no HTTP.
 * Run: npm test
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTransition, cancellationRefund, settleDeposit, lateDays } from '../src/domain/bookingRules.js';
import { quoteRental } from '../src/utils/pricing.js';
import { parseDay, rentalDays } from '../src/utils/dates.js';

test('rule 2: rental total = days x price per day + 5% service fee + deposit', () => {
  const product = { pricePerDay: 400, securityDeposit: 3000 };
  const q = quoteRental(product, parseDay('2026-11-16'), parseDay('2026-11-18'));
  assert.equal(q.days, 3);
  assert.equal(q.rentalPrice, 1200);
  assert.equal(q.serviceFee, 60);
  assert.equal(q.rentalTotal, 4260);
});

test('rule 2: rental period counts both start and end day', () => {
  assert.equal(rentalDays(parseDay('2026-11-16'), parseDay('2026-11-16')), 1);
  assert.equal(rentalDays(parseDay('2026-12-31'), parseDay('2027-01-02')), 3);
});

test('rule 2: impossible dates are rejected, not rolled over', () => {
  assert.equal(parseDay('2026-02-31'), null);
  assert.equal(parseDay('16-11-2026'), null);
  assert.ok(parseDay('2028-02-29'));
});

test('rule 3: each action is allowed only from its own status', () => {
  assert.equal(checkTransition('approve', 'owner', 'pending').ok, true);
  assert.equal(checkTransition('pay', 'renter', 'approved').to, 'confirmed');
  assert.equal(checkTransition('handover', 'owner', 'confirmed').to, 'active');
  assert.equal(checkTransition('return', 'owner', 'active').to, 'completed');

  // skipping a step is a conflict (409)
  assert.deepEqual(
    [checkTransition('pay', 'renter', 'pending').code, checkTransition('return', 'owner', 'confirmed').code],
    [409, 409]
  );
  // finished bookings cannot move again
  for (const status of ['rejected', 'cancelled', 'completed']) {
    for (const [action, role] of [['approve', 'owner'], ['pay', 'renter'], ['cancel', 'renter']]) {
      assert.equal(checkTransition(action, role, status).ok, false, `${action} from ${status}`);
    }
  }
});

test('rule 3: only the right role may act (403)', () => {
  assert.equal(checkTransition('approve', 'renter', 'pending').code, 403);
  assert.equal(checkTransition('pay', 'owner', 'approved').code, 403);
  assert.equal(checkTransition('handover', 'renter', 'confirmed').code, 403);
  assert.equal(checkTransition('return', 'renter', 'active').code, 403);
});

test('rule 3: cancel rules differ for renter and owner; active rentals cannot be cancelled', () => {
  assert.equal(checkTransition('cancel', 'renter', 'pending').ok, true);
  assert.equal(checkTransition('cancel', 'owner', 'pending').ok, false);
  assert.equal(checkTransition('cancel', 'owner', 'confirmed').ok, true);
  assert.equal(checkTransition('cancel', 'renter', 'active').ok, false);
  assert.equal(checkTransition('cancel', 'owner', 'active').ok, false);
});

test('rule 4: paid booking cancelled before handover is refunded in full, unpaid gets nothing', () => {
  assert.equal(cancellationRefund({ status: 'confirmed', paymentStatus: 'successful', rentalTotal: 4260 }), 4260);
  assert.equal(cancellationRefund({ status: 'approved', paymentStatus: 'unpaid', rentalTotal: 4260 }), 0);
});

test('rule 4: deposit deduction is capped by the deposit and needs reported damage', () => {
  assert.deepEqual(settleDeposit({ securityDeposit: 3000, condition: 'minor_damage', deduction: 500 }), {
    ok: true,
    deduction: 500,
    refund: 2500,
  });
  assert.equal(settleDeposit({ securityDeposit: 3000, condition: 'major_damage', deduction: 3001 }).ok, false);
  assert.equal(settleDeposit({ securityDeposit: 3000, condition: 'good', deduction: 1 }).ok, false);
  assert.equal(settleDeposit({ securityDeposit: 0, condition: 'good' }).refund, 0);
});

test('late days are counted only after the end date', () => {
  assert.equal(lateDays(parseDay('2026-11-18'), parseDay('2026-11-18')), 0);
  assert.equal(lateDays(parseDay('2026-11-18'), parseDay('2026-11-21')), 3);
  assert.equal(lateDays(parseDay('2026-11-18'), parseDay('2026-11-17')), 0);
});

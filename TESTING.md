# forNow — Testing

Run everything with `npm test`. It runs two files:

- `server/tests/rules.test.js` — pure unit tests: no database, no HTTP.
- `server/tests/api.test.js` — end-to-end API tests against a real MongoDB. This is in-memory by default, or uses `TEST_MONGO_URI` if set.

Current result: **21 tests, 21 passing.**

Rules are numbered as in `DESIGN.md`. Paths are relative to the repo root.

| Rule | Test file:line | If untested — what stops you |
|---|---|---|
| 1. A Product can never be reserved twice for overlapping dates | `server/tests/api.test.js:257` (an overlapping request after approval gets 409)<br>`server/tests/api.test.js:251` (an overlapping pending request is auto-rejected on approve)<br>`server/tests/api.test.js:260` (Reserved Dates are hidden from date search)<br>`server/tests/api.test.js:382` (dates are free again after cancellation) | **Gap:** two *different* overlapping requests approved at the same instant are not tested, **and not prevented**. Each approval passes its Availability Check before the other is written. Stopping it needs a transaction or a lock (see DESIGN.md → AI use). Today the only safeguard is that one Owner approves from one screen, one click at a time. |
| 2. The server alone decides the price | `server/tests/rules.test.js:17` (400 × 3 days + 5% + 3000 deposit = 4260)<br>`server/tests/rules.test.js:22` (start and end day both counted, across a year boundary)<br>`server/tests/rules.test.js:26` (an impossible date like 31 Feb is rejected, not rolled over)<br>`server/tests/api.test.js:178` (the Quote endpoint)<br>`server/tests/api.test.js:212` (the price stored on the Booking)<br>`server/tests/api.test.js:277` (the amount charged equals the Rental Total) | — |
| 3. A Booking moves one step at a time, and only the right person can move it | `server/tests/rules.test.js:40` (skipping a step → 409)<br>`server/tests/rules.test.js:51` (wrong role → 403)<br>`server/tests/rules.test.js:57` (cancel rules per role; active can't be cancelled)<br>`server/tests/api.test.js:238` (Renter can't approve)<br>`server/tests/api.test.js:248` (double approve → 409)<br>`server/tests/api.test.js:294` (cancel while active → 409)<br>`server/tests/api.test.js:362` (Handover before start date → 409)<br>`server/tests/api.test.js:406` (two payments at the same moment → exactly one 200 and one 409) | — (see the note below on what this test found) |
| 4. Money follows the Booking | `server/tests/rules.test.js:66` (paid + cancelled → full Refund)<br>`server/tests/rules.test.js:76` (deduction over the deposit → refused)<br>`server/tests/rules.test.js:77` (deduction without reported damage → refused)<br>`server/tests/api.test.js:300` (the API refuses an oversized deduction)<br>`server/tests/api.test.js:313` (deposit 2000 − 500 deduction → Refund 1500)<br>`server/tests/api.test.js:375` (full Refund of 420 on cancel) | **Partial gap:** a *failed* charge is not tested. The mock gateway (`server/src/utils/payments.js:11`) always succeeds and cannot be swapped in tests without editing it. A real gateway would need a test double passed in. |
| 5. Only the Renter of a Completed Booking can review, once | `server/tests/api.test.js:286` (review before completion → 409)<br>`server/tests/api.test.js:326` (the Owner can't review → 404)<br>`server/tests/api.test.js:344` (second review → 409)<br>`server/tests/api.test.js:347` (average Rating updated to 4) | — |

**Rules tested:** 5 of 5. Rule 1 is tested only for requests made one after another; its at-the-same-moment case is an open gap. Rule 4's failed-payment path is untested.

**One weak test:** `server/tests/api.test.js:391` — `assert.ok(list.body.items.length >= 4)` only counts rows. It would still pass if the owner list leaked other Owners' Bookings, or showed the wrong statuses, because it never checks *whose* Bookings come back. It should assert that every returned Booking's `owner` is the logged-in Owner.

**What the concurrency test found:** `api.test.js:398` failed about 1 run in 4 against FerretDB, a MongoDB-compatible database. Both payments succeeded, because FerretDB's `findOneAndUpdate` is not atomic (in a separate check, both updates won 200 times out of 200). Real MongoDB is atomic per document, but we didn't want "no double charge" to depend on the database engine. Each charge now reserves a unique *Idempotency Key* first (`server/src/controllers/bookingController.js:266`), and the second payment is refused by the unique index before the gateway is called. After the fix, 6 runs in a row passed.

**Also worth knowing:**

- **Dates depend on the clock.** The API tests build dates from the real clock (`server/tests/api.test.js:22`). A run that starts just before midnight in `APP_TIMEZONE` could see "today" change partway through.
- **No automated UI tests.** The React client has none. We checked the full flow (list → request → approve → pay → handover → return → review) by hand in the browser.

# forNow — Design

Terms in *italics* are defined in `UBIQUITOUS_LANGUAGE.md`. All paths are relative to the repo root.

## Five rules forNow enforces

1. **A Product can never be reserved twice for overlapping dates.**
   Once a *Rental Request* is approved, its *Rental Period* becomes *Reserved Dates* until the *Booking* is completed or cancelled. Approving a request automatically rejects other pending requests for overlapping dates. Reserved Dates are also hidden from date searches.
   Enforced in: `server/src/utils/availability.js:5` (overlap filter), `server/src/utils/availability.js:50` (the check), `server/src/controllers/bookingController.js:150` (re-check on approve), `server/src/controllers/bookingController.js:161` (auto-reject).

2. **The server alone decides the price.**
   *Rental Total* = *Price per Day* × *Rental Duration* (start and end day both counted) + 5% *Service Fee* + *Security Deposit*. The client never sends a price, and the price is copied onto the Booking when the request is made.
   Enforced in: `server/src/utils/pricing.js:10`, `server/src/utils/dates.js:35`, `server/src/controllers/bookingController.js:90`.

3. **A Booking moves forward one step at a time, and only the right person can move it.**
   The order is pending → approved → confirmed → active → completed, with rejected and cancelled as exits.
   - Only the *Owner* can approve, reject, mark the *Handover* or record the *Return*.
   - Only the *Renter* can pay.
   - Once a Booking is active, nobody can cancel it.
   - Two clicks at the same moment can never both succeed, and a Booking is never charged twice.

   Enforced in: `server/src/domain/bookingRules.js:15` (the table of allowed moves), `server/src/domain/bookingRules.js:49` (the check), `server/src/controllers/bookingController.js:39` (atomic status change), `server/src/controllers/bookingController.js:266` (one charge per Booking via the unique *Idempotency Key*).

4. **Money follows the Booking.**
   - A confirmed (paid) Booking cancelled before Handover gets a full *Refund*.
   - After the Return, the *Security Deposit* comes back minus a *Deposit Deduction*. The deduction can never be more than the deposit, and it is only allowed if damage was reported.

   Enforced in: `server/src/domain/bookingRules.js:72`, `server/src/domain/bookingRules.js:80`, `server/src/controllers/bookingController.js:216`, `server/src/controllers/bookingController.js:332`.

5. **Only the Renter of a Completed Booking can leave a Review, and only once.**
   The product's average *Rating* is recalculated after every Review.
   Enforced in: `server/src/controllers/reviewController.js:21`, `server/src/controllers/reviewController.js:24`, `server/src/controllers/reviewController.js:27`, and the unique index at `server/src/models/Review.js:7`.

## Three design decisions

### Decision 1: the Rental Status rules live in one pure module

- **Principle:** Single Responsibility Principle, plus the dependency rule. The core decides and depends on nothing, while the outer layers depend on it.
- **Where:** `server/src/domain/bookingRules.js:15` (`TRANSITIONS`) and `server/src/domain/bookingRules.js:49` (`checkTransition`). The controller uses them through `authorize` at `server/src/controllers/bookingController.js:60`.
- **Before:** each of the six handlers in `bookingController.js` carried its own copy of the rules:
  - `if (!isOwner) throw ApiError.forbidden(...)`
  - `requireStatus(booking, ['pending'], 'approve')`
  - in `cancelBooking`, an inline list `isRenter ? ['pending','approved','confirmed'] : ['approved','confirmed']`
  - in `returnBooking`, the deposit arithmetic.

  The controller had two reasons to change: HTTP handling and business rules. The rules could only be tested through HTTP and a database.
- **Why we changed it:** the rules are now one table plus three small functions (`cancellationRefund`, `settleDeposit`, `lateDays`). The module imports no Express or Mongoose. Changing a rule means editing one file. The rules are unit-tested in milliseconds (`server/tests/rules.test.js`) without starting MongoDB.

### Decision 2: the Rating average is computed in plain code, not with a database-specific aggregation

- **Principle:** Stable Dependencies Principle. Depend on the most basic, most widely supported database operation, `find`, rather than an engine-specific feature.
- **Where:** `server/src/controllers/reviewController.js:7` (`refreshProductRating`).
- **Before:** a MongoDB aggregation pipeline, `$group` with the `$avg` accumulator. When we ran the test suite against a MongoDB-compatible server (FerretDB), it failed with "`$avg` is not implemented". A later attempt still using `$match` + `$group` returned no rows on that engine.
- **Why we changed it:** our core rule ("the Product shows the average of its Ratings") should not break because the hosting database supports a smaller set of features. We now read the Ratings for one Product (`.select('rating').lean()`) and average them in JavaScript. A Product has a small number of Reviews, so the cost is negligible, and the same code runs on MongoDB, Atlas and FerretDB.

### Decision 3: "an empty form field means not provided" is decided once, in the validation layer

- **Principle:** Single Responsibility Principle, applied at the HTTP boundary. Input quirks are cleaned up where input enters, so controllers only ever see clean domain values.
- **Where:** `server/src/validators/schemas.js:8` (`emptyToUndefined`) and `server/src/validators/schemas.js:22` (`optNum`).
- **Before:** optional numbers were written as `num(...).optional()`. Product Listings are sent as multipart form data, so every field arrives as a string, and an empty *Security Deposit* box arrives as `""`. `.optional()` only skips `undefined`, so `""` went on to be converted to a number, became `NaN`, and the request was rejected with "must be a number". An Owner could not leave an optional field blank.
- **Why we changed it:** the fix belongs in one place, not in every controller. `optNum` and `optInt` first turn `""` into `undefined`, then apply `.optional()` inside the preprocessing step. Controllers apply defaults (`?? 0`, `?? 1`) to values that are already clean.

## One boundary: the payment gateway

**Where the core stops:** `chargeWithGateway({ amount, method })` at `server/src/utils/payments.js:11`.

The booking logic in `payBooking` (`server/src/controllers/bookingController.js:245`) relies only on the result's shape, `{ ok, transactionId, error }`. Everything that follows is our own code and data:

- reserving the *Payment* under its *Idempotency Key* before the gateway is called
- recording the result
- moving the Booking from approved to confirmed
- issuing an automatic *Refund* if the Booking changed during payment (`server/src/controllers/bookingController.js:294`)

**What it protects us from:** the payment provider's SDK and its network behaviour, such as Razorpay or Stripe API changes, webhooks, timeouts and test vs live keys. Today the function is a mock that always succeeds. Switching to a real provider means rewriting this one function. No controller, model or rule changes.

**Honest limit:** the boundary is a module function, not an interface passed into the controller (dependency injection), so tests cannot swap in a failing gateway without editing the module. The "payment failed" path (`server/src/controllers/bookingController.js:274`, the `if (!result.ok)` block) is therefore not tested; see `TESTING.md`.

## AI use

| Tool | Used for |
|---|---|
| Claude (Anthropic) | Scaffolding the Express API and React pages from our `UBIQUITOUS_LANGUAGE.md`; writing the first versions of the API tests; extracting `bookingRules.js` and writing its unit tests; drafting these documents, which we then checked line by line against the code. |
| _add any other tools your team used (Copilot, ChatGPT…)_ | |

**One AI suggestion we rejected:** for the race in Rule 1 (an Owner approving two overlapping requests at the same instant), the AI suggested wrapping the approval in a MongoDB multi-document transaction.
**Why we rejected it:** transactions need a replica set. Our local development and test databases are standalone servers, so the app would behave differently locally and in production, and the tests could not run the real code path. We kept the simpler atomic single-document update, which already makes double-clicks on the *same* Booking safe. We recorded the remaining cross-Booking race as a known gap in `TESTING.md` instead of hiding it.

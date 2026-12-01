# forNow — Ubiquitous Language

forNow connects **Renters** who need a product for a short time with **Owners** who rent it out.
These are the words the product is about. Requirements, UI text, code and tests use them, and only them.

All paths are relative to the repo root.

## People

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| User | A person with a forNow account. Every User can be a Renter, an Owner, or both. | Account, Customer, Member | `server/src/models/User.js:7` |
| Renter | The User who asks to rent a Product. In a Booking, the `renter` role. | Borrower, Buyer, Client, Tenant | `server/src/models/Booking.js:49`, `server/src/domain/bookingRules.js:22` |
| Owner | The User who lists a Product and is responsible for handing it over under the agreed terms. | Seller, Lender, Host, Vendor | `server/src/models/Product.js:27`, `server/src/models/Booking.js:50` |
| User Verification | A flag showing that forNow has checked a User's identity. Every account is verified, because signing in at all requires proving ownership of a real campus Google account on the allowed email domain. | KYC, Badge | `server/src/models/User.js:27` |

## Products

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| Product | The physical item being rented, such as a camera, tent or drill. One `Product` record holds both the item and its Product Listing. | Item, Asset, Thing | `server/src/models/Product.js:25` |
| Product Listing | The information an Owner publishes about a Product: title, description, images, price, Location and Listing Status. | Ad, Post, Offer | `server/src/models/Product.js:25`, `server/src/controllers/productController.js:121` |
| Listing Status | Whether a Product Listing can be found and rented: `active` (visible and rentable), `unavailable` (visible, not rentable), `inactive` (hidden). | Paused, Draft, Archived | `server/src/models/Product.js:19` |
| Product Category | A group of similar Products, e.g. cameras, tools, travel. | Type, Section | `server/src/models/Product.js:3` |
| Product Condition | The Owner's stated physical condition: new, like new, good, fair. | Quality, Grade | `server/src/models/Product.js:16` |
| Product Image | A photo of the Product (at most 6 per listing). | Picture, Media | `server/src/models/Product.js:32` |
| Location | Always `DAIICT` campus plus the optional pickup spot (`area`) where the Product is picked up. | Address, Place | `server/src/models/Product.js:39` |
| Price per Day | What the Owner charges for one day of renting. | Rate, Daily price | `server/src/models/Product.js:37` |
| Security Deposit | A refundable amount added to the Rental Total that protects the Owner against damage. | Caution money, Bond, Hold | `server/src/models/Product.js:38`, `server/src/models/Booking.js:67` |

## Finding a product

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| Search Query | The words a User types to find Products (matched against title, description and category). | Keyword, Term | `server/src/validators/schemas.js:139` |
| Filter | A criterion that narrows Search Results: category, campus pickup spot (`area`), price range or dates. | Facet | `server/src/controllers/productController.js:23` |
| Sorting | The order of Search Results: newest, price low/high, top rated. | Ordering | `server/src/controllers/productController.js:53` |
| Availability | The days on which a Product can be rented. It depends on the Owner's optional window (`availableFrom` / `availableTo`), the min/max days, and the Reserved Dates of other Bookings. | Free dates, Calendar | `server/src/models/Product.js:44` |
| Availability Check | Deciding whether a Product can be rented for a given Rental Period. | Date check, Validation | `server/src/utils/availability.js:15` |
| Reserved Dates | The dates held by a Booking whose status is approved, confirmed or active. Other Renters cannot get them. | Blocked, Locked | `server/src/models/Booking.js:26` |

## Renting

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| Rental Request | What a Renter submits to rent a Product for a Rental Period. It is a Booking record whose Rental Status is still `pending`, `approved` or `rejected`. | Order, Enquiry, Reservation | `server/src/controllers/bookingController.js:67` |
| Booking | The record of one Renter renting one Product for one Rental Period, from request to completion. Once it is `confirmed` (paid), UI and docs call it a Booking instead of a Rental Request. | Order, Reservation, Deal, Transaction | `server/src/models/Booking.js:46` |
| Rental | The arrangement as a whole: a Renter using an Owner's Product for an agreed period and price. Used in UI headings ("My rentals"); it is not a separate record. | Hire, Lease | `client/src/pages/Dashboard.jsx:10` |
| Rental Period | The agreed start and end dates. **Both days are included.** | Duration (that's a number), Slot, Range | `server/src/models/Booking.js:59`, `server/src/models/Booking.js:60` |
| Rental Duration | The number of days in the Rental Period. | Length, Nights | `server/src/models/Booking.js:61`, `server/src/utils/dates.js:35` |
| Rental Price | Price per Day × Rental Duration. | Subtotal, Cost | `server/src/models/Booking.js:65` |
| Service Fee | forNow's fee: a share of the Rental Price (5% by default). | Commission, Platform charge | `server/src/models/Booking.js:66`, `server/src/utils/pricing.js:13` |
| Rental Total | Rental Price + Service Fee + Security Deposit. This is what the Renter pays. | Grand total, Amount, Bill | `server/src/models/Booking.js:68`, `server/src/utils/pricing.js:15` |
| Quote | The Rental Total the server calculates for chosen dates before a request exists. | Estimate | `server/src/utils/pricing.js:10` |
| Rental Status | Where a Booking is in the workflow (see the table below). | State, Stage, Phase | `server/src/models/Booking.js:15` |
| Handover | The Owner giving the Product to the Renter. It turns a `confirmed` Booking into `active`. | Pickup, Delivery, Start | `server/src/domain/bookingRules.js:19`, `server/src/controllers/bookingController.js:308` |
| Return | The Renter giving the Product back. The Owner records it, which turns `active` into `completed`. | Check-in, Drop-off | `server/src/models/Booking.js:80`, `server/src/controllers/bookingController.js:327` |
| Damage Report | The Owner's description of damage, written when recording the Return. | Incident, Complaint | `server/src/models/Booking.js:83` |
| Deposit Deduction | The part of the Security Deposit the Owner keeps because of damage. It can never be more than the deposit. | Penalty, Fine, Charge | `server/src/models/Booking.js:84`, `server/src/domain/bookingRules.js:80` |
| Late Days | The number of days after the end of the Rental Period that the Return happened. | Delay | `server/src/domain/bookingRules.js:96` |
| Timeline | The history of Rental Status changes on a Booking: who made each change, when, and with what note. | Log, Audit trail, History | `server/src/models/Booking.js:89` |
| Product Snapshot | The title, image and city copied onto a Booking when it is made, so the history still reads correctly if the listing changes or is deleted. | Cache, Copy | `server/src/models/Booking.js:52` |

### Rental Statuses

| Status | Definition | Named in code at |
|---|---|---|
| Pending | Rental Request sent; waiting for the Owner. | `server/src/domain/bookingRules.js:16` |
| Approved | The Owner accepted. The dates are now Reserved Dates, and the Renter must pay. | `server/src/domain/bookingRules.js:16` |
| Rejected | The Owner declined, or another request for overlapping dates was approved. | `server/src/domain/bookingRules.js:17` |
| Confirmed | Paid. From here on it is called a Booking. | `server/src/domain/bookingRules.js:18` |
| Active | Handed over; the rental is in progress. | `server/src/domain/bookingRules.js:19` |
| Overdue | **Not stored.** An Active Booking whose end date has passed. It is calculated each time it is read. | `server/src/models/Booking.js:96` |
| Completed | The Return has been recorded. | `server/src/domain/bookingRules.js:20` |
| Cancelled | Cancelled by the Renter (pending / approved / confirmed) or the Owner (approved / confirmed). | `server/src/domain/bookingRules.js:21` |

## Money

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| Payment | One money movement linked to a Booking. It is either a **charge** (Renter pays) or a **refund** (Renter gets money back). | Transaction, Order | `server/src/models/Payment.js:10` |
| Refund | A Payment of type `refund`: the full Rental Total on cancellation, or the Security Deposit minus any Deposit Deduction after the Return. | Reversal, Chargeback | `server/src/models/Payment.js:14`, `server/src/utils/payments.js:17` |
| Payment Method | How the Renter paid: UPI, card, net banking or wallet. | Mode, Channel | `server/src/models/Payment.js:4` |
| Payment Status | The money state of a **Booking**: unpaid, successful, failed, refunded, partially refunded. It is separate from the Rental Status. | Paid status, Billing state | `server/src/models/Booking.js:71`, `server/src/models/Booking.js:28` |
| Transaction ID | The unique reference of one Payment. | Receipt no., Ref | `server/src/models/Payment.js:19` |
| Idempotency Key | A unique key on each Payment. Every charge for a Booking uses the same key (`charge:<bookingId>`), so the database refuses a second simultaneous charge. | Lock, Token | `server/src/models/Payment.js:22`, `server/src/controllers/bookingController.js:266` |

## Trust

| Term | Definition | Aliases to avoid | Named in code at |
|---|---|---|---|
| Rating | A 1–5 score the Renter gives after a Completed Booking. A Product shows the average of its Ratings. | Stars, Score | `server/src/models/Review.js:9`, `server/src/models/Product.js:49` |
| Review | A Rating plus an optional comment. At most one per Booking. | Feedback, Testimonial | `server/src/models/Review.js:4` |
| Notification | An in-app message telling a User that something happened to their Rental Request or Booking. | Alert, Message, Ping | `server/src/models/Notification.js:3` |

**Defined in the brief but not built:** *Dispute* (a disagreement between Users) has no code. It is out of scope, and nothing in the code uses the word.

---

## Flagged ambiguities

Each entry is a place where one word means two things, or two words mean one thing, with the decision on which one wins.

1. **"Booking" means two things.** In the brief, a Booking is only the confirmed reservation. In the code, the `Booking` model (`server/src/models/Booking.js:46`) stores the whole lifecycle, including requests that are still pending or were rejected.
   **Winner:** in the code, `Booking` is the record at every stage. In UI and docs, the Rental Status decides the name: *Rental Request* while pending / approved / rejected, *Booking* from confirmed onward. The UI follows this rule in `client/src/pages/BookingDetail.jsx:358`.

2. **"Product" and "Product Listing" are two words for one record.** There is a single `Product` model (`server/src/models/Product.js:25`).
   **Winner:** *Product* in code and for the physical item. *Product Listing* only when talking about what the Owner publishes or controls (Listing Status, edit, delete).

3. **"Owner" is defined twice in the brief** (once under Users, once under Products), with slightly different wording.
   **Winner:** one definition: the User responsible for the Product and its Handover. In code it is `Product.owner` and `Booking.owner`, and both point to the same User.

4. **"Active" means two things.** It is a Listing Status (`server/src/models/Product.js:19`) and a Rental Status (`server/src/domain/bookingRules.js:19`).
   **Winner:** both stay, because they belong to different records. Always qualify the word: "active listing" vs "active rental".

5. **"Unavailable" vs "Availability".** The Listing Status `unavailable` is the Owner switching the Product off. *Availability* is about dates.
   **Winner:** *Availability* is only about dates. For the switch, say "Listing Status unavailable".

6. **"Pending" means two things.** It is a Rental Status and a Payment record status (`server/src/models/Payment.js:18`).
   **Winner:** *Pending* alone always means the Rental Status. A charge is `pending` only between reserving it and the gateway's answer, after which it becomes successful or failed. In prose we always say "payment pending".

7. **"Payment" means two things.** It is the record type (charge **and** refund) and, in everyday speech, only the charge.
   **Winner:** *Payment* is the record. Say *charge* or *Refund* for the direction. The UI labels rows "Payment" / "Refund" accordingly.

8. **Payment Status `partially_refunded` is shown as "Deposit refunded"** (`client/src/utils/format.js:64`). Two labels, one value.
   **Winner:** the code value `partially_refunded` (only part of the Rental Total came back). "Deposit refunded" is just its UI label and must not be used in docs or code.

9. **"Request" was used for confirmed bookings.** The owner's dashboard tab used to say "Requests for my products" but also listed confirmed and completed Bookings.
   **Winner:** renamed to "Rentals of my products" (`client/src/pages/Dashboard.jsx:12`). Likewise, the owner's "Pause listing" button became "Make inactive" (`client/src/pages/ProductDetail.jsx:286`) to match Listing Status.

10. **"Overdue" is a status but is never stored.** It appears in Rental Status lists, while the database only ever holds `active`.
    **Winner:** it is calculated, not stored: `displayStatus` (`server/src/models/Booking.js:100`). Code that changes statuses must never write `overdue`.

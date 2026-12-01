# forNow — DAIICT Campus Rental Marketplace

**Live URL:** https://REPLACE-WITH-YOUR-APP.onrender.com  ← _replace after deploying (see [Deploy](#deploy))_

**forNow** is a campus-exclusive peer-to-peer rental marketplace for **DAIICT** (`@dau.ac.in` accounts only — no outsiders). It connects **Renters** who need gear for a short period with **Owners** on campus who rent out their items by the day. Built with MongoDB, Express, React (Vite), Tailwind CSS, and Node.js.

| Document | What it covers |
|---|---|
| [UBIQUITOUS_LANGUAGE.md](UBIQUITOUS_LANGUAGE.md) | Domain terms, where each is named in code, flagged ambiguities |
| [DESIGN.md](DESIGN.md) | 5 core business rules, 3 design decisions, the payment boundary |
| [TESTING.md](TESTING.md) | Which rule is tested where, test coverage, and known gaps |

---

## 1. Features

| Area | What's included |
|---|---|
| **Campus-only authentication** | Google Sign-In (`@dau.ac.in` accounts only — first sign-in creates the account automatically; no passwords or outsider access). Protected routes enforce campus-domain JWT tokens across both client and API. |
| **User profiles** | Edit name, phone, bio, and profile photo; view public profiles and active campus listings. |
| **Product listings** | Create, edit, toggle status (`active`, `inactive`, `unavailable`), or delete listings with up to 6 images (JPG/PNG/WEBP, 5 MB each), category, condition, daily price, security deposit, min/max rental days, and optional availability window. Pickup location is always **DAIICT** with an optional campus pickup spot (e.g. `HOR-Men`, `CEP`, `SAC`, `Library`). |
| **Search, discovery & map** | Keyword search, category, campus pickup spot (`area`), price range, and date-availability filter; sort by newest, price, or rating with pagination; interactive Leaflet campus map preview via OpenStreetMap Nominatim. |
| **Server-side availability & quotes** | Live date check validating past dates, min/max duration, owner availability window, and overlapping bookings, returning a server-calculated price quote (`days × pricePerDay + 5% serviceFee + securityDeposit`). |
| **Atomic rental workflow** | State machine: `pending → approved → confirmed → active → completed`, plus `rejected`, `cancelled`, and computed `overdue`. Status transitions are atomic; approving a booking automatically declines overlapping pending requests. |
| **Payments & refunds** | Demo checkout (UPI, card, net banking, wallet) with unique `Idempotency-Key` protection against double charges. Cancelling a paid booking before handover issues a full refund; returning an item refunds the security deposit minus any damage deduction. |
| **Return tracking** | Owner records return condition (`good`, `minor_damage`, `major_damage`), damage notes, deposit deduction, and late days. |
| **Ratings & reviews** | One review (1–5 stars + comment) per completed rental by the renter; product `ratingAvg` and `ratingCount` update automatically. |
| **Notifications** | In-app notifications for every booking status change with an unread counter badge in the navbar. |
| **Security** | Helmet (with Google GSI CSP), CORS, rate-limited auth endpoint, Zod input validation, regex-escaped search queries, role and ownership checks on every action, and contact details revealed only after booking confirmation. |

---

## 2. Installation & Execution

### Prerequisites
- **Node.js** `18.18+` and **npm**
- **MongoDB** (local MongoDB instance or a [MongoDB Atlas](https://www.mongodb.com/atlas) cluster)
- **Google OAuth Client ID** (Web application):
  1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
  2. Create (or select) a project → **Create Credentials → OAuth client ID** → **Web application**.
  3. Add `http://localhost:5173` (and your production URL after deploying) under **Authorized JavaScript origins**.
  4. Copy the Client ID (`xxxxx.apps.googleusercontent.com`) — no client secret is needed.

### Local Setup

```bash
git clone https://github.com/kkhushie/fornow.git
cd fornow

# 1. Install root, server, and client dependencies
npm run install:all

# 2. Configure environment variables (Windows: use `copy` instead of `cp`)
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env` (set `MONGO_URI` and `GOOGLE_CLIENT_ID`) and `client/.env` (set `VITE_GOOGLE_CLIENT_ID` to the same Google OAuth Client ID, keeping `VITE_API_URL` empty in development).

### Seed & Run

```bash
# Seed demo DAIICT listings (optional — clears existing data)
npm run seed

# Start both API (:5001) and React dev server (:5173)
npm run dev
```

Open **http://localhost:5173** and **Sign in with Google** using an `@dau.ac.in` account.

> **Note on seeded accounts:** `npm run seed` creates placeholder owners (`seed-owner@dau.ac.in`, `seed-renter@dau.ac.in`) solely so Home/Browse have sample campus listings. They have no real Google login, so sign in with your own `@dau.ac.in` account.

### Available Scripts

| Command | Description |
|---|---|
| `npm run install:all` | Install dependencies for root, `server/`, and `client/` |
| `npm run dev` | Run Express API (`:5001`) and Vite React client (`:5173`) concurrently |
| `npm run seed` | Seed MongoDB with sample DAIICT listings |
| `npm test` | Run server unit & end-to-end API tests (23 tests via `mongodb-memory-server`) |
| `npm run lint --prefix client` | Run ESLint on `client/` |
| `npm run build` | Build production client bundle into `client/dist/` |
| `npm start` | Start production Express API (serves `client/dist/` when `NODE_ENV=production`) |
| `node scripts/check-citations.mjs` | Verify all `file:line` references in root markdown docs |

### Deploy (Render)

1. Create a MongoDB Atlas cluster, allow `0.0.0.0/0` under Network Access, and copy the connection string.
2. Connect the repository on [Render](https://render.com) via **New → Blueprint** (`render.yaml`).
3. Set `MONGO_URI`, `CLIENT_URL` (your Render URL), and `GOOGLE_CLIENT_ID` in Render, and set `VITE_GOOGLE_CLIENT_ID` for the client build. Add the Render URL to your Google OAuth **Authorized JavaScript origins**.
4. Optionally run `npm run seed --prefix server` in the Render shell for demo listings. _(Note: uploaded files on Render's free plan are ephemeral across restarts.)_

---

## 3. Project Structure

```text
fornow/
├── client/
│   ├── index.html                    # Loads Google Identity Services script
│   ├── vite.config.js                # Vite config + dev proxy (/api, /uploads -> :5001)
│   ├── .env.example                  # Client environment template
│   └── src/
│       ├── api/client.js             # Axios instance, JWT interceptor, image URL helper
│       ├── components/               # Layout, HeroArt, LocationMap, ProductCard, UI primitives
│       ├── config/brand.js           # Brand & campus constants (DAIICT, dau.ac.in)
│       ├── context/AuthContext.jsx   # Auth state & Google sign-in handler
│       ├── pages/                    # Home, Auth, Browse, ProductDetail, ListingForm,
│       │                             # Dashboard, BookingDetail, Notifications, Profile, PublicProfile
│       └── utils/format.js           # Categories (Lucide icons), INR/date formatting, status labels
├── server/
│   ├── .env.example                  # Server environment template
│   ├── tests/
│   │   ├── rules.test.js             # Unit tests for pure booking/pricing domain rules
│   │   └── api.test.js               # End-to-end API integration tests
│   └── src/
│       ├── config/                   # db.js (MongoDB connection), env.js (validated env config)
│       ├── controllers/              # auth, products, bookings, payments, reviews, notifications
│       ├── domain/bookingRules.js    # Pure state-machine & settlement rules
│       ├── middleware/               # auth (JWT + campus check), validate, objectId, upload, error
│       ├── models/                   # User, Product, Booking, Payment, Review, Notification
│       ├── routes/index.js           # All REST API routes under /api
│       ├── utils/                    # googleAuth, availability, pricing, dates, payments, notify, ApiError
│       ├── validators/schemas.js     # Zod request validation schemas
│       ├── app.js                    # Express app setup, Helmet CSP, CORS, static/SPA serving
│       ├── server.js                 # Server bootstrap & graceful shutdown
│       └── seed.js                   # DAIICT sample data seeder
├── scripts/check-citations.mjs       # Validates file:line citations across root docs
├── render.yaml                       # Render Blueprint deployment config
└── package.json                      # Monorepo orchestration scripts
```

---

## 4. API Endpoints

All endpoints are prefixed with `/api`. 🔒 = requires `Authorization: Bearer <token>` from a verified `@dau.ac.in` account.

| Method | Route | Description |
|---|---|---|
| `GET` | `/health` | Health check (`{ success: true, status: "ok" }`) |
| `POST` | `/auth/google` | Verify Google ID token (`{ credential }`), enforce campus domain, return `{ token, user }` |
| `POST` | `/auth/dev-login` | Test-only login bypass (mounted **only** when `NODE_ENV=test`) |
| `GET` 🔒 | `/auth/me` | Get authenticated user profile |
| `PUT` 🔒 | `/auth/me` | Update profile (`name`, `phone`, `bio`, optional `avatar` multipart upload) |
| `GET` 🔒 | `/users/:id` | Public profile and active listings of a campus user |
| `GET` 🔒 | `/products` | Search & filter listings (`q, category, area, city, minPrice, maxPrice, startDate, endDate, sort, page, limit`) |
| `GET` 🔒 | `/products/mine` | Listings owned by the current user |
| `GET` 🔒 | `/products/:id` | Single listing details and reviews |
| `GET` 🔒 | `/products/:id/availability?startDate&endDate` | Date availability check and server-side price quote |
| `GET` 🔒 | `/products/:id/booked-dates` | Upcoming reserved date ranges for a listing |
| `POST` 🔒 | `/products` | Create listing (`multipart/form-data`, up to 6 `images[]`) |
| `PUT` 🔒 | `/products/:id` | Update owned listing (`multipart/form-data`, `keepImages` JSON array + `images[]`) |
| `PATCH` 🔒 | `/products/:id/status` | Change listing status (`{ status: "active" \| "inactive" \| "unavailable" }`) |
| `DELETE` 🔒 | `/products/:id` | Delete owned listing (blocked if ongoing rentals exist) |
| `POST` 🔒 | `/bookings` | Create rental request (`{ productId, startDate, endDate, message }`) |
| `GET` 🔒 | `/bookings?as=renter\|owner&status=` | List bookings as renter or owner, optionally filtered by status |
| `GET` 🔒 | `/bookings/:id` | Booking details, role, and associated payments |
| `PATCH` 🔒 | `/bookings/:id/approve` | Owner approves pending request (`{ note }`) and auto-rejects overlaps |
| `PATCH` 🔒 | `/bookings/:id/reject` | Owner rejects pending request (`{ note }`) |
| `PATCH` 🔒 | `/bookings/:id/cancel` | Renter or owner cancels booking (`{ reason }`; refunds if already paid) |
| `POST` 🔒 | `/bookings/:id/pay` | Renter pays for approved booking (`{ method }`) → `confirmed` |
| `PATCH` 🔒 | `/bookings/:id/handover` | Owner marks handover → `active` |
| `PATCH` 🔒 | `/bookings/:id/return` | Owner records return (`{ condition, damageNotes, depositDeduction }`) → `completed` |
| `GET` 🔒 | `/payments` | Payment and refund history for current user |
| `POST` 🔒 | `/reviews` | Submit rating/review for completed booking (`{ bookingId, rating, comment }`) |
| `GET` 🔒 | `/reviews/product/:id` | Reviews for a product |
| `GET` 🔒 | `/notifications` | Current user's notifications |
| `GET` 🔒 | `/notifications/unread-count` | Unread notification count |
| `PATCH` 🔒 | `/notifications/:id/read` | Mark a notification as read |
| `PATCH` 🔒 | `/notifications/read-all` | Mark all notifications as read |

Error responses follow `{ success: false, message, details? }` with standard HTTP status codes (`400`, `401`, `403`, `404`, `409`).

---

## 5. Environment-Variable Requirements

### Server (`server/.env` — see `server/.env.example`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | Runtime mode (`development`, `production`, or `test`) |
| `PORT` | No | `5001` | Port the Express server listens on |
| `MONGO_URI` | Yes (prod) | `mongodb://127.0.0.1:27017/fornow` | MongoDB connection string |
| `JWT_SECRET` | **Yes (prod)** | `dev-only-insecure-secret-change-me` | Secret key used to sign/verify JWT session tokens |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiration duration |
| `GOOGLE_CLIENT_ID` | **Yes** | `dev-placeholder.apps.googleusercontent.com` (dev only) | Google OAuth Web Client ID used to verify Google ID tokens |
| `ALLOWED_EMAIL_DOMAIN` | No | `dau.ac.in` | Email domain permitted to sign in and access the platform |
| `CAMPUS_LOCATION` | No | `DAIICT` | Fixed campus location stored on users and listings |
| `CLIENT_URL` | No | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `SERVICE_FEE_RATE` | No | `0.05` | Platform service fee fraction applied to rental price (`0.05` = 5%) |
| `APP_TIMEZONE` | No | `Asia/Kolkata` | IANA time zone used to determine "today" for rental dates |
| `UPLOAD_DIR` | No | `server/uploads` | Optional directory override for uploaded images |

### Client (`client/.env` — see `client/.env.example`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_URL` | No | `/api` | API base URL. Leave empty in local development so Vite proxies `/api` to `http://localhost:5001`; set to full URL including `/api` (e.g. `https://api.example.com/api`) when hosted separately. |
| `VITE_GOOGLE_CLIENT_ID` | **Yes** | — | Google OAuth Web Client ID for the Sign in with Google button (must match `GOOGLE_CLIENT_ID`). |

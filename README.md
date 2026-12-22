# 🏨 StayHub — Hotel Booking Platform

A full-stack hotel booking platform (MERN) built as a portfolio-grade project,
not a CRUD demo. Covers search/discovery, multi-room bookings, a real
inventory-hold mechanism to prevent double-booking, mock payments, and basic
hotel-admin / platform-admin operations.

## What's implemented

**Customer flow**
- Search with autocomplete (destinations + hotels), popular destinations, featured hotels
- Filters (price, rating, amenities) + sorting
- Hotel details page with live availability per room type
- **Multi-room bookings** — one booking can contain several room types, each with its own add-on services
- Add-on services priced by 5 different billing units (per booking / per room / per guest / per night / per room per night)
- Booking review → temporary inventory hold → mock payment → confirmation
- My bookings dashboard with cancellation
- Reviews on completed/confirmed bookings

**Inventory / concurrency (the hard part, spec section 18)**
- `InventoryHold` documents with a TTL expiry protect a room the moment a customer starts checkout
- Hold creation happens inside a MongoDB transaction so two concurrent requests for the last room can't both succeed
- Falls back to a best-effort non-transactional check if Mongo isn't running as a replica set (standalone dev instances don't support transactions)
- A 60s sweeper releases holds whose TTL already lapsed, as a safety net
- Payment confirmation is idempotent via a unique `gatewayReference`

**Hotel admin**
- Register a property (goes to `pending` until approved)
- Manage room types, services, view bookings, basic revenue/rating analytics

**Platform admin**
- Approve/reject/suspend hotels, feature hotels on the homepage
- User management (activate/deactivate)
- Platform-wide revenue report

**Not implemented (see "What's next" below)** — real payment gateway integration, hotel image uploads, booking modification, coupons/campaigns, notifications, full test suite, CI/CD pipeline. These were listed as later phases in the original spec (sections 22-23) and are the natural next steps.

## Stack

- **Backend:** Node.js, Express, MongoDB/Mongoose, JWT auth, bcrypt
- **Frontend:** React 18, Vite, React Router, Tailwind CSS, Axios
- **Infra:** Docker + docker-compose (Mongo runs as a single-node replica set so transactions work)

## Project structure

```
hotel-booking-platform/
├── backend/
│   └── src/
│       ├── modules/          # one folder per feature (auth, hotels, bookings, inventory-holds, ...)
│       ├── models/           # Mongoose schemas
│       ├── middlewares/      # auth, role guard, error handler
│       ├── config/
│       ├── seed.js           # demo data
│       ├── app.js
│       └── server.js
└── frontend/
    └── src/
        ├── pages/             # one file per route
        ├── components/        # shared UI
        ├── api/                # axios clients per module
        └── context/            # AuthContext
```

## Running locally

### Option A — Docker (recommended, gets replica-set Mongo for free)

```bash
docker compose up --build
```

Then seed demo data once containers are up:
```bash
docker compose exec backend node src/seed.js
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api

### Option B — Manual

**Backend**
```bash
cd backend
cp .env.example .env      # edit MONGO_URI if needed
npm install
npm run seed               # optional demo data
npm run dev
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```
Vite proxies `/api` to `http://localhost:5000` (see `vite.config.js`), so no CORS setup is needed in dev.

> **Note on transactions:** the inventory-hold service uses MongoDB transactions, which require a replica set. A plain `mongod` running standalone (e.g. `brew services start mongodb-community`) does **not** support them — the code detects this and falls back to a non-transactional check, but for the real race-condition protection, run Mongo as a replica set (docker-compose does this automatically) or use MongoDB Atlas (which is always a replica set).

## Setting up a hotel + a platform admin account

**Platform admin is never self-signup** (that would let anyone grant themselves control over the whole platform). It's provisioned by whoever runs the server:

```bash
cd backend
npm run create-admin -- "Jane Doe" jane@yourcompany.com "a-strong-password"
```

Run this again with the same email any time to promote an existing user to `platform_admin`. (The seed script also creates one for you at `admin@platform.com` / `password123` — fine for local testing, not for anything real.)

**Hotel owners self-signup** — on the Register page there's now an "I own a property" toggle. Signing up that way creates a `hotel_admin` account and drops the owner straight into `/hotel-admin`, where the flow is:

1. **Register the property** — name, city, address, description. It's created with `status: 'pending'`.
2. **Log in as the platform admin** (the account you just created) → Admin console → Hotels tab → filter by `pending` → **Approve**. The property is now publicly bookable.
3. **Back in the hotel owner's account** → Property dashboard → **Rooms tab** → add each room type with its `basePricePerNight` and `totalUnits`. This is exactly the price + availability control from the spec: `basePricePerNight` is what customers pay per night, `totalUnits` is how many rooms of that type exist — the availability engine (`availability.service.js`) does the rest, computing live bookable stock per date range from that number automatically. No separate "availability calendar" screen is needed since availability is derived, not manually toggled.
4. **Services tab** (optional) — add extras like breakfast or airport pickup, each with its own pricing unit.
5. Prices can be changed any time by adding new room types or editing existing ones (`PATCH /api/hotel-admin/room-types/:roomTypeId`) — changes apply to new bookings immediately; already-confirmed bookings keep their price snapshot (see `BookingRoom.pricePerNight`).

So the two accounts you need are: one platform admin (via `create-admin`) to approve hotels, and one or more hotel-owner accounts (via the Register page toggle) to actually list properties and set their own prices/inventory.

## Demo accounts (after running the seed script)

| Role | Email | Password |
|---|---|---|
| Platform admin | admin@platform.com | password123 |
| Hotel admin (owns "The Grand Hyderabad") | owner@hotel.com | password123 |

Sign up as a new customer from the app itself.

## API overview

```
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me

GET    /api/hotels                       search + filter + sort
GET    /api/hotels/featured
GET    /api/hotels/destinations
GET    /api/hotels/autocomplete?q=
GET    /api/hotels/:id
GET    /api/hotels/:id/rooms/availability?checkIn=&checkOut=
GET    /api/hotels/:id/services
GET    /api/hotels/:id/reviews
POST   /api/hotels/:id/reviews           (auth)

POST   /api/bookings                      (auth) create booking + inventory hold
GET    /api/bookings/my                   (auth)
GET    /api/bookings/:id                  (auth)
PATCH  /api/bookings/:id/cancel           (auth)

POST   /api/payments/:bookingId/confirm   (auth) mock payment, idempotent

POST   /api/hotel-admin/hotels                          (hotel_admin)
PATCH  /api/hotel-admin/hotels/:hotelId
POST   /api/hotel-admin/hotels/:hotelId/room-types
PATCH  /api/hotel-admin/room-types/:roomTypeId
POST   /api/hotel-admin/hotels/:hotelId/services
GET    /api/hotel-admin/hotels/:hotelId/bookings
GET    /api/hotel-admin/hotels/:hotelId/analytics

GET    /api/platform-admin/hotels?status=            (platform_admin)
PATCH  /api/platform-admin/hotels/:hotelId/status
PATCH  /api/platform-admin/hotels/:hotelId/featured
GET    /api/platform-admin/users
PATCH  /api/platform-admin/users/:userId/active
GET    /api/platform-admin/report
```

## What's next

Following the phased plan from the original spec:
1. **Booking modification, coupons, notifications** — the remaining post-booking customer flow
2. **Real payment gateway** (Stripe/Razorpay) via webhooks, replacing `payment.controller.js`'s mock confirm
3. **Testing** — unit tests for `pricing.util.js` and `availability.service.js` first (they carry the real business logic), then integration/API tests
4. **CI/CD** — GitHub Actions running tests + building Docker images on push
5. **Image uploads** for hotels/rooms (S3 or Cloudinary)
6. **Rate limiting & caching** on the search endpoints (Redis) once real traffic patterns justify it — per the "don't add infra without a problem it solves" principle from the original spec

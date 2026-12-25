# StayHub — Hotel Booking Platform

[![CI](https://github.com/NALAM-VENKAT/HOTEL-BOOKING-SYSTEM/actions/workflows/ci.yml/badge.svg)](https://github.com/NALAM-VENKAT/HOTEL-BOOKING-SYSTEM/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/MongoDB-7%2B-47A248?logo=mongodb&logoColor=white)

A full-stack (MERN) hotel booking platform with search, multi-room bookings, inventory holds that
prevent double-booking, mock payments, and separate hotel-owner and platform-admin consoles.

## Features

**Guests**
- Search with autocomplete, popular destinations and featured hotels
- Filters (price, rating, amenities) and sorting
- Live room availability for the selected dates
- Multi-room bookings, each room type with its own add-on services
- Mock payment, resumable for unpaid bookings while the hold lasts
- Free cancellation up to 24 hours before check-in
- One review per completed stay

**Hotel owners**
- Register a property (published after admin approval)
- Manage room types, prices, inventory and services
- View bookings and basic revenue and rating analytics

**Platform admins**
- Approve, reject, suspend and feature hotels
- Activate or deactivate users
- Platform-wide revenue report

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router, Tailwind CSS, Axios |
| Backend | Node.js, Express, Mongoose, JWT, bcrypt |
| Database | MongoDB (single-node replica set, for transactions) |
| Tooling | Docker Compose, Node test runner, GitHub Actions |

## How double-booking is prevented

Starting checkout creates an `InventoryHold` with an expiry time inside a MongoDB transaction.
Concurrent holds on the same room type conflict and retry, so two guests cannot both take the last
room. Unpaid bookings expire with their hold, and a sweeper releases lapsed holds.

Transactions need a replica set. Docker Compose and MongoDB Atlas provide one. On a standalone
`mongod` the app falls back to a non-transactional check, which does not give the same guarantee.

## Getting started

### Option A: Docker (recommended)

1. Create a `.env` file next to `docker-compose.yml`:

   ```env
   JWT_SECRET=replace-with-a-long-random-string
   ```

2. Start the stack:

   ```bash
   docker compose up --build
   ```

3. Optionally load demo data. This **wipes the database**; `--force` is required because the
   container runs in production mode.

   ```bash
   docker compose exec backend node src/seed.js --force
   ```

Open the app at http://localhost:5173. The API is at http://localhost:5000/api.

### Option B: Manual

Requires Node.js 22 and MongoDB.

```bash
# Terminal 1: backend
cd backend
cp .env.example .env   # edit MONGO_URI and JWT_SECRET
npm install
npm run seed           # optional demo data (wipes the database)
npm run dev

# Terminal 2: frontend
cd frontend
npm install
npm run dev
```

Vite proxies `/api` to `http://localhost:5000` during development.

## Accounts

The seed script creates these accounts for **local testing only**:

| Role | Email | Password |
|---|---|---|
| Platform admin | admin@platform.com | password123 |
| Hotel owner | owner@hotel.com | password123 |

Guests sign up in the app. Hotel owners use the "I own a property" option on the Register page.

Platform admins cannot self-register. Create one on the server:

```bash
cd backend
npm run create-admin -- "Jane Doe" jane@example.com "a-strong-password"
```

## API overview

All routes are prefixed with `/api`.

| Area | Endpoints | Access |
|---|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | Public / signed in |
| Hotels | `GET /hotels`, `/hotels/featured`, `/hotels/destinations`, `/hotels/autocomplete`, `/hotels/:id` | Public |
| Rooms and services | `GET /hotels/:id/rooms/availability`, `GET /hotels/:id/services` | Public |
| Reviews | `GET /hotels/:id/reviews`, `POST /hotels/:id/reviews` | Public / signed in |
| Bookings | `POST /bookings`, `GET /bookings/my`, `GET /bookings/:id`, `PATCH /bookings/:id/cancel` | Signed in |
| Payments | `POST /payments/:bookingId/confirm` | Signed in |
| Hotel owner | `/hotel-admin/*` | `hotel_admin`, `platform_admin` |
| Platform admin | `/platform-admin/*` | `platform_admin` |

## Testing

```bash
cd backend
npm install
npm test
```

The tests start their own temporary MongoDB, so `mongod` must be on your `PATH` (or set
`MONGOD_PATH` to its full path). CI runs the tests and the frontend build on every push.

## Project structure

```
├── backend/
│   ├── src/
│   │   ├── modules/       # one folder per feature
│   │   ├── models/        # Mongoose schemas
│   │   ├── middlewares/   # auth, roles, rate limit, errors
│   │   ├── config/
│   │   └── utils/
│   └── test/              # API tests
├── frontend/
│   └── src/
│       ├── pages/         # one file per route
│       ├── components/    # shared UI
│       ├── api/           # API clients
│       └── context/       # auth state
├── docs/                  # bug audit and fixes
└── docker-compose.yml
```

## Roadmap

- Real payment gateway (Stripe or Razorpay) with webhooks
- Booking changes, coupons and notifications
- Image uploads for hotels and rooms
- Frontend tests
- Search caching

See the [bug audit](docs/bug-audit.md) for issues found and fixed.

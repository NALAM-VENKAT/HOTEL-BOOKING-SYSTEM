<p align="center"><img src="docs/banner.svg" alt="StayHub: hotel booking platform" width="100%"></p>

<p align="center">
<b>A full-stack hotel booking platform for guests, hotel owners and platform admins.</b>
</p>

<p align="center">
<a href="https://github.com/NALAM-VENKAT/HOTEL-BOOKING-SYSTEM/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/NALAM-VENKAT/HOTEL-BOOKING-SYSTEM/actions/workflows/ci.yml/badge.svg"></a>
<img alt="Node.js" src="https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white">
<img alt="Express" src="https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white">
<img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black">
<img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white">
<img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-7%2B-47A248?logo=mongodb&logoColor=white">
</p>

<p align="center">
<a href="#screenshots">Screenshots</a> ·
<a href="#features">Features</a> ·
<a href="#architecture">Architecture</a> ·
<a href="#how-booking-works">Booking flow</a> ·
<a href="#getting-started">Quick start</a> ·
<a href="#api-reference">API</a> ·
<a href="#known-limitations">Limitations</a>
</p>

---

StayHub is a full-stack (MERN) hotel booking platform. Guests search for hotels, book several room
types with add-on services, and pay through a simulated checkout. Hotel owners manage their property,
and platform admins approve listings and oversee the marketplace. Temporary **inventory holds**
inside MongoDB transactions stop two guests from booking the same last room.

> **Project status:** a portfolio and learning project. Payments are simulated and no real money moves.
> See [Known limitations](#known-limitations) before deploying it anywhere.

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [How booking works](#how-booking-works)
- [Data model](#data-model)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Demo accounts and data](#demo-accounts-and-data)
- [API reference](#api-reference)
- [Security](#security)
- [Testing and CI](#testing-and-ci)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)

## Screenshots

Taken from a local run with demo data. Click an image to enlarge it.

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/home.png" alt="Home page"><br><sub>Home and search</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/search.png" alt="Search results with filters"><br><sub>Search results and filters</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/hotel.png" alt="Room and extras selection"><br><sub>Choosing rooms and extras</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/review.png" alt="Booking review"><br><sub>Reviewing the booking</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/payment.png" alt="Simulated payment"><br><sub>Price breakdown and payment</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/my-bookings.png" alt="My bookings"><br><sub>Booking history</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/owner-dashboard.png" alt="Property dashboard"><br><sub>Hotel owner dashboard</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/admin-dashboard.png" alt="Admin console"><br><sub>Platform admin console</sub></td>
  </tr>
</table>

## Features

### Guests

- Home page with featured hotels, popular destinations and search autocomplete
- Search by city or hotel name, filter by price, rating and amenities, and sort results
- Live room availability for the chosen dates, with a low-stock warning at 3 rooms or fewer
- Multi-room bookings across room types, each with its own add-on services
- Price breakdown showing rooms, services and tax before payment
- Simulated payment that can be resumed while the room hold is still active
- Booking history and cancellation
- One review per stay, available after check-out

### Hotel owners

- Register a property, which goes live once a platform admin approves it
- Add and edit room types: price, number of rooms, occupancy and active status
- Add and edit services with five pricing models
- View the property's bookings
- Overview of revenue, booking count, average rating and review count

### Platform admins

- Approve, reject, suspend and feature hotels
- Activate or deactivate user accounts
- Platform report: revenue, bookings, customers and pending hotels
- Review moderation (API only, no screen yet)

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 8, React Router 7, Tailwind CSS 3, Axios |
| Backend | Node.js, Express 4, Mongoose 9 |
| Database | MongoDB (replica set, required for transactions) |
| Authentication | JSON Web Tokens, bcrypt password hashing |
| Testing | Node.js built-in test runner |
| DevOps | Docker Compose, nginx, GitHub Actions |

## Architecture

```mermaid
flowchart LR
    U[Browser] --> F[React single-page app]
    F -->|/api with JWT| A[Express REST API]
    A --> M[(MongoDB replica set)]
    S[Sweeper, every 60 s] --> M
```

In development, Vite serves the app on port `5173` and proxies `/api` to the API on port `5000`.
In Docker, nginx serves the built app and does the same proxying.

The backend is organised by feature. Each folder in `backend/src/modules` holds the routes and
controllers for one area, and shared concerns (authentication, roles, rate limiting, error handling)
live in `middlewares`.

## How booking works

```mermaid
sequenceDiagram
    actor G as Guest
    participant API
    participant DB as MongoDB

    G->>API: POST /api/bookings
    loop each room type
        API->>DB: Transaction: check availability and create hold
    end
    API->>DB: Save booking as pending_payment
    API-->>G: Booking with price breakdown
    G->>API: POST /api/payments/:bookingId/confirm
    API->>DB: Verify holds are still active
    API->>DB: Mark holds converted, booking confirmed
    API-->>G: Payment and confirmed booking
```

### Preventing double-booking

Each hold is created in a transaction that first writes to the room type document. Two requests for
the same room type therefore conflict, and MongoDB retries one of them against fresh data, so both
cannot claim the last room. If any room line in a booking fails, the holds already made are released.

```
available = total rooms - confirmed bookings on those dates - active holds on those dates
```

A check-out and a check-in on the same day do not overlap.

### Booking lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending_payment
    pending_payment --> confirmed: payment succeeds
    pending_payment --> expired: hold lapses
    pending_payment --> cancelled: guest cancels
    confirmed --> cancelled: guest cancels in time
    confirmed --> completed: check-out date passes
```

| Rule | Behaviour |
|---|---|
| Hold duration | 10 minutes by default (`INVENTORY_HOLD_MINUTES`) |
| Cancellation | A confirmed booking can be cancelled up to 24 hours before check-in, with a full (simulated) refund |
| Tax | Flat 12% on rooms and services |
| Occupancy | Guest count cannot exceed the capacity of the selected rooms |
| Payment retries | Confirming an already paid booking returns the original payment |
| Currency | INR |

### Service pricing models

| Unit | Price is multiplied by |
|---|---|
| `PER_BOOKING` | 1 |
| `PER_ROOM` | number of rooms |
| `PER_GUEST` | number of guests |
| `PER_NIGHT` | number of nights |
| `PER_ROOM_PER_NIGHT` | rooms × nights |

## Data model

```mermaid
erDiagram
    USER ||--o| HOTEL : owns
    HOTEL ||--o{ ROOM_TYPE : offers
    HOTEL ||--o{ SERVICE : offers
    USER ||--o{ BOOKING : makes
    HOTEL ||--o{ BOOKING : receives
    BOOKING ||--|{ BOOKING_ROOM : contains
    ROOM_TYPE ||--o{ BOOKING_ROOM : "booked as"
    ROOM_TYPE ||--o{ INVENTORY_HOLD : reserves
    BOOKING ||--o{ PAYMENT : has
    BOOKING ||--o| REVIEW : receives
```

| Collection | Purpose |
|---|---|
| `User` | Account with a role: `customer`, `hotel_admin` or `platform_admin` |
| `Hotel` | Property details, policies, approval status and rating |
| `RoomType` | A category of room with a nightly price and a room count |
| `Service` | An optional extra with a pricing unit |
| `Booking` | Dates, guests, price breakdown and status |
| `BookingRoom` | One room-type line in a booking, including its services |
| `InventoryHold` | A temporary reservation with an expiry time |
| `Payment` | A simulated payment record, at most one successful per booking |
| `Review` | Rating and comment, at most one per booking |

## Getting started

```bash
git clone https://github.com/NALAM-VENKAT/HOTEL-BOOKING-SYSTEM.git
cd HOTEL-BOOKING-SYSTEM
```

### Option A: Docker Compose

Requires Docker.

1. Create a `.env` file next to `docker-compose.yml`:

   ```env
   JWT_SECRET=replace-with-a-long-random-string
   ```

2. Start the stack:

   ```bash
   docker compose up --build
   ```

3. Optionally load demo data. This **wipes the database**, and `--force` is required because the
   container runs in production mode.

   ```bash
   docker compose exec backend node src/seed.js --force
   ```

Open http://localhost:5173. The API is at http://localhost:5000/api.

### Option B: Manual setup

Requires Node.js 22 and MongoDB.

**1. Start MongoDB as a single-node replica set** (skip this if you use MongoDB Atlas):

```bash
mongod --dbpath /path/to/data --replSet rs0
```

Then, once, in a second terminal:

```bash
mongosh --eval "rs.initiate()"
```

**2. Start the backend:**

```bash
cd backend
cp .env.example .env
npm install
npm run seed   # optional demo data, wipes the database
npm run dev
```

In `.env`, set a `JWT_SECRET` and add the replica set to the connection string:

```env
MONGO_URI=mongodb://localhost:27017/hotel_booking?replicaSet=rs0
```

**3. Start the frontend** in another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

> On a standalone `mongod` the app still runs, but it falls back to a non-transactional availability
> check that **can overbook** under concurrent requests.

## Configuration

Backend environment variables (see `backend/.env.example`):

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://localhost:27017/hotel_booking` | MongoDB connection string |
| `JWT_SECRET` | development placeholder | Token signing key. Must be set to a unique value in production |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `INVENTORY_HOLD_MINUTES` | `10` | How long rooms stay reserved during checkout |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Origin allowed by CORS |
| `LOGIN_RATE_MAX` | `10` | Login attempts allowed per IP in 15 minutes |
| `NODE_ENV` | unset | `production` enforces a real secret and blocks seeding without `--force` |

## Demo accounts and data

`npm run seed` creates one approved hotel (*The Grand Hyderabad*) with two room types, four services
and these accounts, for **local testing only**:

| Role | Email | Password |
|---|---|---|
| Platform admin | admin@platform.com | password123 |
| Hotel owner | owner@hotel.com | password123 |

> These passwords are public. Never load the demo data on a deployment others can reach.

Guests sign up in the app. Hotel owners choose "I own a property" on the Register page. Platform
admins cannot self-register, so create one on the server:

```bash
cd backend
npm run create-admin -- "Jane Doe" jane@example.com "a-strong-password"
```

## API reference

All routes are prefixed with `/api`. Protected routes expect `Authorization: Bearer <token>`.
Responses have the shape `{ "success": true, "data": ... }`, or `{ "success": false, "message": "..." }`
on errors.

### Public

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/auth/register` | Create a guest or hotel owner account |
| POST | `/auth/login` | Sign in (rate limited) |
| GET | `/hotels` | Search. Query: `q`, `city`, `name`, `minPrice`, `maxPrice`, `minRating`, `amenities`, `sort`, `page`, `limit` |
| GET | `/hotels/featured` | Featured hotels |
| GET | `/hotels/destinations` | Popular cities |
| GET | `/hotels/autocomplete?q=` | Suggestions for cities and hotels |
| GET | `/hotels/:id` | Hotel with its room types |
| GET | `/hotels/:hotelId/rooms/availability?checkIn=&checkOut=` | Available rooms for the dates |
| GET | `/hotels/:hotelId/services` | Add-on services |
| GET | `/hotels/:hotelId/reviews` | Visible reviews |

`sort` accepts `price_asc`, `price_desc`, `rating_desc` or `popular`.

### Signed in

| Method | Endpoint | Description |
|---|---|---|
| GET | `/auth/me` | Current user |
| POST | `/bookings` | Hold rooms and create a booking |
| GET | `/bookings/my` | Your bookings |
| GET | `/bookings/:id` | Booking details (guest, that hotel's owner or a platform admin) |
| PATCH | `/bookings/:id/cancel` | Cancel your booking |
| POST | `/payments/:bookingId/confirm` | Complete the simulated payment |
| POST | `/hotels/:hotelId/reviews` | Review a finished stay |

Example booking request:

```json
{
  "hotelId": "<hotel id>",
  "checkIn": "2027-03-10",
  "checkOut": "2027-03-13",
  "guests": 2,
  "rooms": [
    { "roomTypeId": "<room type id>", "quantity": 1, "services": [{ "serviceId": "<service id>" }] }
  ]
}
```

### Hotel owner (`hotel_admin`)

Owners can only access their own property.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/hotel-admin/my-hotel` | Your property |
| POST | `/hotel-admin/hotels` | Register a property |
| PATCH | `/hotel-admin/hotels/:hotelId` | Update the property |
| GET, POST | `/hotel-admin/hotels/:hotelId/room-types` | List or add room types |
| PATCH | `/hotel-admin/room-types/:roomTypeId` | Update a room type |
| GET, POST | `/hotel-admin/hotels/:hotelId/services` | List or add services |
| PATCH | `/hotel-admin/services/:serviceId` | Update a service |
| GET | `/hotel-admin/hotels/:hotelId/bookings` | Property bookings |
| GET | `/hotel-admin/hotels/:hotelId/analytics` | Revenue and rating summary |

### Platform admin (`platform_admin`)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/platform-admin/hotels?status=` | List hotels |
| PATCH | `/platform-admin/hotels/:hotelId/status` | Set `pending`, `approved`, `rejected` or `suspended` |
| PATCH | `/platform-admin/hotels/:hotelId/featured` | Feature or unfeature |
| GET | `/platform-admin/users?role=` | List users |
| PATCH | `/platform-admin/users/:userId/active` | Activate or deactivate |
| PATCH | `/platform-admin/reviews/:reviewId/moderate` | Set `visible`, `flagged` or `removed` |
| GET | `/platform-admin/report` | Platform summary |

## Security

- Passwords are hashed with bcrypt and never returned by the API
- Role-based access control, with ownership checks on hotels and bookings
- The public sign-up cannot create platform admins
- Deactivated accounts are rejected even if their token is still valid
- Owners can edit only an allow-list of fields, so they cannot approve or feature their own hotel
- Search input is escaped before being used in regular expressions
- Login attempts are rate limited
- Server errors return a generic message

## Testing and CI

```bash
cd backend
npm install
npm test
```

The API tests start their own temporary MongoDB replica set, so `mongod` must be on your `PATH`
(or set `MONGOD_PATH` to its full path). They cover concurrency and overbooking, validation, access
control, payments, cancellation and reviews.

[GitHub Actions](.github/workflows/ci.yml) runs the backend tests and the frontend build on every
push and pull request. It does not build or run the Docker images.

The [bug audit](docs/bug-audit.md) records the issues found in the project and how they were fixed.

## Project structure

```
├── backend/
│   ├── src/
│   │   ├── modules/       # auth, hotels, rooms, services, bookings, payments,
│   │   │                  # reviews, inventory-holds, hotel-admin, platform-admin
│   │   ├── models/        # Mongoose schemas
│   │   ├── middlewares/   # auth, roles, rate limit, errors
│   │   ├── config/        # environment and database
│   │   ├── utils/         # dates, transactions, access checks
│   │   ├── app.js         # Express app
│   │   ├── server.js      # startup and expiry sweeper
│   │   └── seed.js        # demo data
│   └── test/              # API tests
├── frontend/
│   └── src/
│       ├── pages/         # one file per screen
│       ├── components/    # shared UI
│       ├── api/           # API clients
│       ├── context/       # authentication state
│       └── utils/
├── docs/                  # bug audit
└── docker-compose.yml
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `[db] connection error` on startup | Check that MongoDB is running and `MONGO_URI` is correct |
| `JWT_SECRET must be set...` | Set a unique `JWT_SECRET` when `NODE_ENV=production` |
| Tests fail to start MongoDB | Put `mongod` on your `PATH` or set `MONGOD_PATH` |
| "Too many attempts" at login | Wait 15 minutes or raise `LOGIN_RATE_MAX` for local work |
| "Your reservation hold has expired" | The checkout took longer than the hold time. Book again |
| PowerShell blocks `npm` scripts | Use `npm.cmd` instead of `npm` |

## Known limitations

- Payments are simulated; there is no payment gateway
- No image uploads
- Bookings cannot be modified, only cancelled
- No email or other notifications
- Each owner account can register one property
- Tax is a fixed 12%
- The login rate limiter is in memory, so it applies per server instance
- The frontend has no automated tests

## Roadmap

- Real payment gateway (Stripe or Razorpay) with webhooks
- Booking changes, coupons and notifications
- Image uploads for hotels and rooms
- Frontend tests
- Review moderation screen
- Search caching

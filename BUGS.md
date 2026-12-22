# StayHub bug list (checked 2026-12-22)

[run] = reproduced against a temporary local database. [code] = found by reading the code, not run.

## Critical
- [x] 1. [run] Overbooking: 8 concurrent requests for the last room all succeeded (5/5 trials). `backend/src/modules/inventory-holds/hold.service.js`
   Fix: inside the transaction, also write to a shared document (e.g. a version counter on RoomType) so concurrent holds conflict and retry.
- [x] 2. [run] Negative room quantity is accepted (total -6720, availability rose from 2 to 8). Service quantity and guests are not validated either. `bookings/booking.controller.js`
   Fix: require positive integers for all three.
- [x] 3. [run] Hotel owners can set status=approved, avgRating, reviewCount and isFeatured on their own hotel, on create and update. `hotel-admin/hotelAdmin.controller.js`
   Fix: whitelist editable fields.
- [x] 4. [code] Same mass assignment on room types: an owner can change `hotel` and move a room type to another property. `updateRoomType`
- [x] 5. [run] Unpaid bookings stay `pending_payment` forever and keep blocking the room after the hold expires. `inventory-holds/`
   Fix: expire the booking when its hold lapses.
- [x] 6. [run] A booking can still be paid after its hold expired. `payments/payment.controller.js`

## High
- [x] 7. [run] Refund is always 0 when cancelling a paid booking: status is overwritten before it is checked. `cancelBooking`
- [x] 8. [run] A pending booking is counted twice (booking + hold): 1 of 5 booked shows 3 available. `inventory-holds/availability.service.js`
- [x] 9. [run] Any hotel_admin can read any booking by ID. `getBookingById`
- [x] 10. [run] Deactivated users' existing tokens still work. `middlewares/auth.js`
- [x] 11. [code] Booking does not check that the room type belongs to the hotel and is active, that the hotel is approved, or that services belong to the hotel and are active. Unknown services are silently skipped. `createBooking`
- [x] 12. [code] Selected extras are attached to every room line, so one-off charges are billed once per room type. `frontend/src/pages/HotelDetails.jsx`, `createBooking`
- [x] 13. [code] Docker: compose maps 27018 and initiates the replica set as `mongo:27018`, but mongod listens on 27017; the backend would probably fail to connect. `docker-compose.yml`
    Fix: ports `"127.0.0.1:27018:27017"`, replica host `mongo:27017`.

## Medium
- [x] 14. [run] Past check-in dates are accepted. Also validate date format. [code]
- [x] 15. [run] Searching `(` returns 500 with a stack trace (unescaped regex in search and autocomplete). `hotels/hotel.controller.js`
- [x] 16. [code] Stack traces are returned unless NODE_ENV=production, which Docker never sets. Invalid IDs and duplicate keys return 500. `middlewares/errorHandler.js`
- [x] 17. [code] JWT secret defaults to `dev_secret`; compose hardcodes a placeholder. No rate limit on login.
- [x] 18. [code] Payment: a client-supplied gatewayReference can return another booking's payment; concurrent confirms can create two payments; a retry gets 400 instead of an idempotent reply; cancelling never marks the payment refunded.
- [x] 19. [code] The 24-hour cancellation policy is not enforced.
- [x] 20. [code] Nothing ever sets bookings to `completed` or `expired`.
- [x] 21. [code] Reviews are allowed before the stay; a duplicate review returns 500; moderating a review does not recalculate the rating or validate the status.
- [x] 22. [code] maxOccupancy is not enforced.
- [x] 23. [code] No minimum values on price, units or quantity in the models. `models/`
- [x] 24. [code] Availability, services and reviews endpoints also serve unapproved hotels.
- [x] 25. [code] Search `page` and `limit` are not validated.
- [x] 26. [code] Booking and its room lines are not saved atomically.
- [x] 27. [code] Seed script deletes all users and hotels with no production guard, leaves old bookings, holds, payments and reviews behind, and fakes a 4.6 rating from 128 reviews.
- [x] 28. [code] Demo admin credentials are shown on the Login page.
- [x] 29. [run] `npm audit`: backend 10 findings (3 critical), frontend 9 (1 critical). Vite and React Router need major upgrades.
    Done: frontend now 0 findings (Vite 8, React Router 7), backend on Mongoose 9. Remaining: 2 moderate in dev-only `nodemon` (minimatch); npm only offers a downgrade.

## Frontend [code]
- [x] 30. No screen to write a review, although the README lists the feature.
- [x] 31. Owners cannot list or edit rooms, prices or services.
- [x] 32. After registering a property, leaving and returning shows the register form again, allowing duplicates.
- [x] 33. A pending booking cannot be paid later; refreshing the payment page loses it.
- [x] 34. Typing a hotel name and pressing Search filters by city only, so it finds nothing.
- [x] 35. No check that check-out is after check-in; dates use UTC and can be a day off.
- [x] 36. Room selection is not reset when dates change.
- [x] 37. Admin, owner and dashboard actions have no error handling.
- [x] 38. Rejected hotels cannot be re-approved from the admin screen.
- [x] 39. Login always redirects home instead of back to the booking.
- [x] 40. Payment confirmation shows raw timestamps; featured hotel cards show no price.

## Project gaps
41. No tests, CI or git repository.
    Partly done: git repository and a backend test suite (`cd backend && npm test`, needs `mongod` on PATH or `MONGOD_PATH`) now exist. CI is still missing; the frontend has no tests.

Not built yet (already listed in the README): real payments, image uploads, booking changes, coupons, notifications.

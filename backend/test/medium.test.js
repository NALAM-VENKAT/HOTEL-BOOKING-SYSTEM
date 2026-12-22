const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const h = require('./helpers');
const Booking = require('../src/models/Booking');
const BookingRoom = require('../src/models/BookingRoom');
const InventoryHold = require('../src/models/InventoryHold');
const Payment = require('../src/models/Payment');
const Hotel = require('../src/models/Hotel');
const Review = require('../src/models/Review');
const { releaseExpiredHolds } = require('../src/modules/inventory-holds/hold.service');

before(h.start);
after(h.stop);
beforeEach(h.reset);

const dates = { checkIn: h.daysFromNow(10), checkOut: h.daysFromNow(12) };
async function setup(units = 5, roomExtra = {}) {
  const owner = await h.makeUser('hotel_admin');
  const hotel = await h.makeHotel(owner.user);
  const room = await h.makeRoomType(hotel, { totalUnits: units, ...roomExtra });
  return { owner, hotel, room };
}
const body = (hotel, room, extra = {}) => ({
  hotelId: String(hotel._id), ...dates, guests: 1, rooms: [{ roomTypeId: String(room._id), quantity: 1 }], ...extra,
});
async function paidBooking(customer, hotel, room) {
  const r = await h.api('POST', '/api/bookings', { token: customer.token, body: body(hotel, room) });
  const id = r.body.data.booking._id;
  await h.api('POST', `/api/payments/${id}/confirm`, { token: customer.token, body: {} });
  return id;
}
// a finished stay, created directly so no date validation is involved
async function pastStay(customer, hotel, room) {
  const b = await Booking.create({
    customer: customer.user._id, hotel: hotel._id, status: 'confirmed',
    checkIn: new Date(Date.now() - 5 * 864e5), checkOut: new Date(Date.now() - 3 * 864e5),
    pricing: { grandTotal: 100 },
  });
  return b;
}

test('#14 past check-in and malformed dates are rejected', async () => {
  const { hotel, room } = await setup();
  const c = await h.makeUser();
  const bad = [
    { checkIn: h.daysFromNow(-2), checkOut: h.daysFromNow(1) },
    { checkIn: 'tomorrow', checkOut: h.daysFromNow(3) },
    { checkIn: h.daysFromNow(3), checkOut: 'x' },
    { checkIn: '2030-02-31', checkOut: '2030-03-03' },
    { checkIn: h.daysFromNow(5), checkOut: h.daysFromNow(5) },
  ];
  for (const d of bad) {
    assert.strictEqual((await h.api('POST', '/api/bookings', { token: c.token, body: body(hotel, room, d) })).status, 400, JSON.stringify(d));
  }
  const av = await h.api('GET', `/api/hotels/${hotel._id}/rooms/availability?checkIn=${h.daysFromNow(-3)}&checkOut=${h.daysFromNow(1)}`);
  assert.strictEqual(av.status, 400);
  assert.strictEqual(await Booking.countDocuments(), 0);
});

test('#15 searching with regex characters does not crash', async () => {
  const owner = await h.makeUser('hotel_admin');
  await h.makeHotel(owner.user, { name: 'Hotel (Grand)' });
  for (const q of ['(', '[', '*', '\\']) {
    const e = encodeURIComponent(q);
    assert.strictEqual((await h.api('GET', `/api/hotels?city=${e}`)).status, 200, q);
    assert.strictEqual((await h.api('GET', `/api/hotels/autocomplete?q=${e}${e}`)).status, 200, q);
  }
  const r = await h.api('GET', `/api/hotels?name=${encodeURIComponent('(Grand')}`);
  assert.strictEqual(r.body.data.length, 1);
});

test('#16 errors: no stack traces, bad ids are 400, duplicates are 409', async () => {
  const c = await h.makeUser();
  const bad = await h.api('GET', '/api/bookings/not-an-id', { token: c.token });
  assert.strictEqual(bad.status, 400);
  assert.strictEqual(bad.body.stack, undefined);
  const reg = { name: 'A', email: 'dup@test.com', password: 'secret12' };
  assert.strictEqual((await h.api('POST', '/api/auth/register', { body: reg })).status, 201);
  const dup = await h.api('POST', '/api/auth/register', { body: reg });
  assert.ok([400, 409].includes(dup.status));
  // validation errors from mongoose are 400, not 500
  const short = await h.api('POST', '/api/auth/register', { body: { name: 'B', email: 'b@test.com', password: '123' } });
  assert.strictEqual(short.status, 400);
  // an unexpected error returns a generic message and no stack, even outside production
  const { errorHandler } = require('../src/middlewares/errorHandler');
  let out;
  const res = { status(code) { out = { code }; return this; }, json(b) { out.body = b; } };
  const origErr = console.error; console.error = () => {};
  errorHandler(new Error('secret internals'), {}, res, () => {});
  console.error = origErr;
  assert.strictEqual(out.code, 500);
  assert.strictEqual(out.body.stack, undefined);
  assert.doesNotMatch(out.body.message, /secret/);
});

test('#17 production refuses a default JWT secret; login is rate limited', async () => {
  const run = (env) => spawnSync(process.execPath, ['-e', "require('./src/config')"], {
    cwd: path.join(__dirname, '..'), env: { PATH: process.env.PATH, ...env }, encoding: 'utf8',
  });
  assert.notStrictEqual(run({ NODE_ENV: 'production' }).status, 0);
  assert.notStrictEqual(run({ NODE_ENV: 'production', JWT_SECRET: 'dev_secret' }).status, 0);
  assert.strictEqual(run({ NODE_ENV: 'production', JWT_SECRET: 'a-long-random-value-0123456789' }).status, 0);
  const compose = fs.readFileSync(path.join(__dirname, '../../docker-compose.yml'), 'utf8');
  assert.doesNotMatch(compose, /JWT_SECRET: change_this/);

  let last;
  for (let i = 0; i < 12; i++) last = await h.api('POST', '/api/auth/login', { body: { email: 'x@test.com', password: 'wrongwrong' } });
  assert.strictEqual(last.status, 429);
});

test('#18 payments: client reference ignored, retry is idempotent, concurrent confirms make one payment, cancel refunds payment', async () => {
  const { hotel, room } = await setup();
  const c = await h.makeUser();
  const other = await h.makeUser();

  const a = await h.api('POST', '/api/bookings', { token: c.token, body: body(hotel, room) });
  const idA = a.body.data.booking._id;
  const payA = await h.api('POST', `/api/payments/${idA}/confirm`, { token: c.token, body: { gatewayReference: 'attacker_ref' } });
  assert.strictEqual(payA.status, 200);
  assert.notStrictEqual(payA.body.data.payment.gatewayReference, 'attacker_ref');

  // another booking cannot reuse that reference to read booking A's payment
  const b = await h.api('POST', '/api/bookings', { token: other.token, body: body(hotel, room) });
  const idB = b.body.data.booking._id;
  const payB = await h.api('POST', `/api/payments/${idB}/confirm`, { token: other.token, body: { gatewayReference: payA.body.data.payment.gatewayReference } });
  assert.strictEqual(payB.status, 200);
  assert.strictEqual(String(payB.body.data.payment.booking), idB);

  // retry after success: same payment, 200
  const retry = await h.api('POST', `/api/payments/${idA}/confirm`, { token: c.token, body: {} });
  assert.strictEqual(retry.status, 200);
  assert.strictEqual(retry.body.data.payment._id, payA.body.data.payment._id);

  // concurrent confirms
  const d = await h.api('POST', '/api/bookings', { token: c.token, body: body(hotel, room) });
  const idD = d.body.data.booking._id;
  const rs = await Promise.all([1, 2, 3, 4].map(() => h.api('POST', `/api/payments/${idD}/confirm`, { token: c.token, body: {} })));
  assert.ok(rs.every((r) => r.status === 200), rs.map((r) => r.status).join());
  assert.strictEqual(await Payment.countDocuments({ booking: idD, status: 'success' }), 1);
  assert.strictEqual((await Booking.findById(idD)).status, 'confirmed');

  // cancelling marks the payment refunded
  const cancel = await h.api('PATCH', `/api/bookings/${idA}/cancel`, { token: c.token, body: {} });
  assert.strictEqual(cancel.status, 200);
  assert.strictEqual((await Payment.findOne({ booking: idA })).status, 'refunded');
});

test('#19 confirmed bookings cannot be cancelled within 24h of check-in', async () => {
  const { hotel, room } = await setup();
  const c = await h.makeUser();
  const id = await paidBooking(c, hotel, room);
  await Booking.updateOne({ _id: id }, { checkIn: new Date(Date.now() + 2 * 3600e3) });
  const r = await h.api('PATCH', `/api/bookings/${id}/cancel`, { token: c.token, body: {} });
  assert.strictEqual(r.status, 400);
  assert.strictEqual((await Booking.findById(id)).status, 'confirmed');
  await Booking.updateOne({ _id: id }, { checkIn: new Date(Date.now() + 30 * 3600e3) });
  assert.strictEqual((await h.api('PATCH', `/api/bookings/${id}/cancel`, { token: c.token, body: {} })).status, 200);
});

test('#20 sweeper completes finished stays and expires lapsed unpaid bookings', async () => {
  const { hotel, room } = await setup();
  const c = await h.makeUser();
  const done = await pastStay(c, hotel, room);
  const unpaid = await Booking.create({
    customer: c.user._id, hotel: hotel._id, status: 'pending_payment', expiresAt: new Date(Date.now() - 1000),
    checkIn: new Date(Date.now() + 864e5), checkOut: new Date(Date.now() + 2 * 864e5),
  });
  const live = await Booking.create({
    customer: c.user._id, hotel: hotel._id, status: 'pending_payment', expiresAt: new Date(Date.now() + 60000),
    checkIn: new Date(Date.now() + 864e5), checkOut: new Date(Date.now() + 2 * 864e5),
  });
  await releaseExpiredHolds();
  assert.strictEqual((await Booking.findById(done._id)).status, 'completed');
  assert.strictEqual((await Booking.findById(unpaid._id)).status, 'expired');
  assert.strictEqual((await Booking.findById(live._id)).status, 'pending_payment');
});

test('#21 reviews: only after the stay, no duplicates, moderation updates rating', async () => {
  const { hotel, room } = await setup();
  const c = await h.makeUser();
  const platform = await h.makeUser('platform_admin');
  const upcoming = await paidBooking(c, hotel, room);
  const early = await h.api('POST', `/api/hotels/${hotel._id}/reviews`, { token: c.token, body: { bookingId: upcoming, rating: 5 } });
  assert.strictEqual(early.status, 400);

  const stay = await pastStay(c, hotel, room);
  const url = `/api/hotels/${hotel._id}/reviews`;
  assert.strictEqual((await h.api('POST', url, { token: c.token, body: { bookingId: String(stay._id), rating: 9 } })).status, 400);
  const ok = await h.api('POST', url, { token: c.token, body: { bookingId: String(stay._id), rating: 4 } });
  assert.strictEqual(ok.status, 201);
  assert.strictEqual((await h.api('POST', url, { token: c.token, body: { bookingId: String(stay._id), rating: 5 } })).status, 409);
  let hot = await Hotel.findById(hotel._id);
  assert.strictEqual(hot.avgRating, 4);
  assert.strictEqual(hot.reviewCount, 1);

  const mod = (status) => h.api('PATCH', `/api/platform-admin/reviews/${ok.body.data._id}/moderate`, { token: platform.token, body: { status } });
  assert.strictEqual((await mod('bogus')).status, 400);
  assert.strictEqual((await mod('removed')).status, 200);
  hot = await Hotel.findById(hotel._id);
  assert.strictEqual(hot.avgRating, 0);
  assert.strictEqual(hot.reviewCount, 0);
  assert.strictEqual((await Review.findById(ok.body.data._id)).status, 'removed');
});

test('#22 guests cannot exceed room capacity', async () => {
  const { hotel, room } = await setup(5, { maxOccupancy: 2 });
  const c = await h.makeUser();
  const post = (guests, quantity = 1) => h.api('POST', '/api/bookings', {
    token: c.token, body: { ...body(hotel, room), guests, rooms: [{ roomTypeId: String(room._id), quantity }] },
  });
  assert.strictEqual((await post(3)).status, 400);
  assert.strictEqual((await post(2)).status, 201);
  assert.strictEqual((await post(4, 2)).status, 201);
  assert.strictEqual((await post(5, 2)).status, 400);
});

test('#23 models reject negative price, units and quantity', async () => {
  const { owner, hotel, room } = await setup();
  const base = `/api/hotel-admin/hotels/${hotel._id}`;
  assert.strictEqual((await h.api('POST', `${base}/room-types`, { token: owner.token, body: { name: 'X', basePricePerNight: -5, totalUnits: 1 } })).status, 400);
  assert.strictEqual((await h.api('POST', `${base}/room-types`, { token: owner.token, body: { name: 'X', basePricePerNight: 5, totalUnits: -1 } })).status, 400);
  assert.strictEqual((await h.api('PATCH', `/api/hotel-admin/room-types/${room._id}`, { token: owner.token, body: { basePricePerNight: -1 } })).status, 400);
  assert.strictEqual((await h.api('POST', `${base}/services`, { token: owner.token, body: { name: 'S', price: -1, pricingUnit: 'PER_ROOM' } })).status, 400);
  assert.strictEqual((await h.api('POST', `${base}/room-types`, { token: owner.token, body: { name: 'OK', basePricePerNight: 100, totalUnits: 2 } })).status, 201);
  await assert.rejects(InventoryHold.create({ roomType: room._id, quantity: 0, checkIn: new Date(), checkOut: new Date(), customer: owner.user._id, expiresAt: new Date() }));
});

test('#24 availability, services and reviews 404 for unapproved hotels', async () => {
  const owner = await h.makeUser('hotel_admin');
  const hotel = await h.makeHotel(owner.user, { status: 'pending' });
  const room = await h.makeRoomType(hotel);
  const q = `checkIn=${dates.checkIn}&checkOut=${dates.checkOut}`;
  assert.strictEqual((await h.api('GET', `/api/hotels/${hotel._id}/rooms/availability?${q}`)).status, 404);
  assert.strictEqual((await h.api('GET', `/api/hotels/${hotel._id}/services`)).status, 404);
  assert.strictEqual((await h.api('GET', `/api/hotels/${hotel._id}/reviews`)).status, 404);
  await Hotel.updateOne({ _id: hotel._id }, { status: 'approved' });
  assert.strictEqual((await h.api('GET', `/api/hotels/${hotel._id}/rooms/availability?${q}`)).status, 200);
  assert.strictEqual((await h.api('GET', `/api/hotels/${hotel._id}/services`)).status, 200);
});

test('#25 search validates page and limit', async () => {
  for (const q of ['page=0', 'page=-1', 'page=abc', 'page=1.5', 'limit=0', 'limit=-5', 'limit=abc', 'limit=100000', 'minPrice=abc']) {
    assert.strictEqual((await h.api('GET', `/api/hotels?${q}`)).status, 400, q);
  }
  assert.strictEqual((await h.api('GET', '/api/hotels?page=2&limit=5')).status, 200);
});

test('#26 booking and its room lines are saved together or not at all', async () => {
  const { hotel, room } = await setup(1);
  const c = await h.makeUser();
  const orig = BookingRoom.insertMany;
  BookingRoom.insertMany = async () => { throw new Error('disk full'); };
  const origErr = console.error; console.error = () => {};
  let r;
  try {
    r = await h.api('POST', '/api/bookings', { token: c.token, body: body(hotel, room) });
  } finally {
    BookingRoom.insertMany = orig;
    console.error = origErr;
  }
  assert.strictEqual(r.status, 500);
  assert.strictEqual(await Booking.countDocuments(), 0);
  // the hold was released too, so the only room is still bookable
  assert.strictEqual((await h.api('POST', '/api/bookings', { token: c.token, body: body(hotel, room) })).status, 201);
});

test('#27 seed refuses production, wipes all collections and fakes no rating', () => {
  const root = path.join(__dirname, '..');
  const res = spawnSync(process.execPath, ['src/seed.js'], {
    cwd: root, encoding: 'utf8', timeout: 20000,
    env: { PATH: process.env.PATH, NODE_ENV: 'production', MONGO_URI: 'mongodb://127.0.0.1:1/none' },
  });
  assert.strictEqual(res.status, 1);
  assert.match(res.stderr, /refusing/);
  const src = fs.readFileSync(path.join(root, 'src/seed.js'), 'utf8');
  for (const m of ['Booking', 'BookingRoom', 'InventoryHold', 'Payment', 'Review']) assert.match(src, new RegExp(`\\b${m}\\b`));
  assert.doesNotMatch(src, /avgRating:\s*4\.6|reviewCount:\s*128/);
});

test('#28 login page no longer shows demo credentials', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../frontend/src/pages/Login.jsx'), 'utf8');
  assert.doesNotMatch(src, /password123|admin@platform\.com|owner@hotel\.com/);
});

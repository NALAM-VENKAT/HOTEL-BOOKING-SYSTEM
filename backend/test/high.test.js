const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const h = require('./helpers');
const Booking = require('../src/models/Booking');
const Service = require('../src/models/Service');
const User = require('../src/models/User');
const { getAvailableUnits } = require('../src/modules/inventory-holds/availability.service');

before(h.start);
after(h.stop);
beforeEach(h.reset);

const dates = { checkIn: h.daysFromNow(10), checkOut: h.daysFromNow(12) };
async function setup(units = 5, hotelExtra = {}) {
  const owner = await h.makeUser('hotel_admin');
  const hotel = await h.makeHotel(owner.user, hotelExtra);
  const room = await h.makeRoomType(hotel, { totalUnits: units });
  return { owner, hotel, room };
}
const body = (hotel, room, quantity = 1, services) => ({
  hotelId: String(hotel._id), ...dates, guests: 2,
  rooms: [{ roomTypeId: String(room._id), quantity, ...(services ? { services } : {}) }],
});

test('#7 cancelling a paid booking refunds the full amount', async () => {
  const { hotel, room } = await setup();
  const c = await h.makeUser();
  const r = await h.api('POST', '/api/bookings', { token: c.token, body: body(hotel, room) });
  const id = r.body.data.booking._id;
  await h.api('POST', `/api/payments/${id}/confirm`, { token: c.token, body: {} });
  const cancel = await h.api('PATCH', `/api/bookings/${id}/cancel`, { token: c.token, body: {} });
  assert.strictEqual(cancel.status, 200);
  const b = await Booking.findById(id);
  assert.strictEqual(b.cancellation.refundAmount, b.pricing.grandTotal);
  assert.ok(b.cancellation.refundAmount > 0);
  // unpaid booking: no refund
  const r2 = await h.api('POST', '/api/bookings', { token: c.token, body: body(hotel, room) });
  await h.api('PATCH', `/api/bookings/${r2.body.data.booking._id}/cancel`, { token: c.token, body: {} });
  assert.strictEqual((await Booking.findById(r2.body.data.booking._id)).cancellation.refundAmount, 0);
});

test('#8 a pending booking is counted once in availability', async () => {
  const { hotel, room } = await setup(5);
  const c = await h.makeUser();
  const r = await h.api('POST', '/api/bookings', { token: c.token, body: body(hotel, room) });
  assert.strictEqual(r.status, 201);
  assert.strictEqual(await getAvailableUnits(room._id, dates.checkIn, dates.checkOut), 4);
  await h.api('POST', `/api/payments/${r.body.data.booking._id}/confirm`, { token: c.token, body: {} });
  assert.strictEqual(await getAvailableUnits(room._id, dates.checkIn, dates.checkOut), 4);
});

test('#9 a hotel_admin cannot read bookings of another hotel', async () => {
  const { hotel, room, owner } = await setup();
  const stranger = await h.makeUser('hotel_admin');
  const platform = await h.makeUser('platform_admin');
  const c = await h.makeUser();
  const other = await h.makeUser();
  const r = await h.api('POST', '/api/bookings', { token: c.token, body: body(hotel, room) });
  const id = r.body.data.booking._id;
  assert.strictEqual((await h.api('GET', `/api/bookings/${id}`, { token: stranger.token })).status, 403);
  assert.strictEqual((await h.api('GET', `/api/bookings/${id}`, { token: other.token })).status, 403);
  assert.strictEqual((await h.api('GET', `/api/bookings/${id}`, { token: owner.token })).status, 200);
  assert.strictEqual((await h.api('GET', `/api/bookings/${id}`, { token: c.token })).status, 200);
  assert.strictEqual((await h.api('GET', `/api/bookings/${id}`, { token: platform.token })).status, 200);
});

test('#10 deactivated users cannot use existing tokens', async () => {
  const c = await h.makeUser();
  assert.strictEqual((await h.api('GET', '/api/bookings/my', { token: c.token })).status, 200);
  await User.updateOne({ _id: c.user._id }, { isActive: false });
  assert.strictEqual((await h.api('GET', '/api/bookings/my', { token: c.token })).status, 403);
});

test('#11 booking validates hotel, room type and services', async () => {
  const { hotel, room } = await setup();
  const { hotel: otherHotel, room: otherRoom } = await setup();
  const c = await h.makeUser();
  const post = (b) => h.api('POST', '/api/bookings', { token: c.token, body: b });

  // room type from a different hotel
  assert.strictEqual((await post(body(hotel, otherRoom))).status, 404);
  // inactive room type
  const inactive = await h.makeRoomType(hotel, { isActive: false });
  assert.strictEqual((await post(body(hotel, inactive))).status, 404);
  // unapproved hotel
  const { hotel: pending, room: pRoom } = await setup(5, { status: 'pending' });
  assert.strictEqual((await post(body(pending, pRoom))).status, 404);
  // unknown, foreign and inactive services are rejected, not skipped
  const foreignSvc = await Service.create({ hotel: otherHotel._id, name: 'X', price: 10, pricingUnit: 'PER_BOOKING' });
  const inactiveSvc = await Service.create({ hotel: hotel._id, name: 'Y', price: 10, pricingUnit: 'PER_BOOKING', isActive: false });
  for (const sid of ['000000000000000000000000', String(foreignSvc._id), String(inactiveSvc._id), 'nope']) {
    assert.strictEqual((await post(body(hotel, room, 1, [{ serviceId: sid }]))).status, 400, sid);
  }
  assert.strictEqual(await Booking.countDocuments(), 0);
  // a valid booking still works
  assert.strictEqual((await post(body(hotel, room))).status, 201);
});

test('#12 a one-off service cannot be attached to several room lines', async () => {
  const { hotel, room } = await setup();
  const room2 = await h.makeRoomType(hotel, { name: 'Suite', totalUnits: 5 });
  const svc = await Service.create({ hotel: hotel._id, name: 'Pickup', price: 500, pricingUnit: 'PER_BOOKING' });
  const c = await h.makeUser();
  const two = (s1, s2) => ({
    hotelId: String(hotel._id), ...dates, guests: 2,
    rooms: [
      { roomTypeId: String(room._id), quantity: 1, services: s1 },
      { roomTypeId: String(room2._id), quantity: 1, services: s2 },
    ],
  });
  const dup = [{ serviceId: String(svc._id), quantity: 1 }];
  assert.strictEqual((await h.api('POST', '/api/bookings', { token: c.token, body: two(dup, dup) })).status, 400);
  const ok = await h.api('POST', '/api/bookings', { token: c.token, body: two(dup, []) });
  assert.strictEqual(ok.status, 201);
  assert.strictEqual(ok.body.data.booking.pricing.servicesTotal, 500);
});

test('#13 docker-compose maps and initiates the replica set on mongod\'s real port', () => {
  const yml = require('fs').readFileSync(require('path').join(__dirname, '../../docker-compose.yml'), 'utf8');
  assert.match(yml, /"127\.0\.0\.1:27018:27017"/);
  assert.match(yml, /host:'mongo:27017'/);
  assert.doesNotMatch(yml, /mongo:27018/);
});

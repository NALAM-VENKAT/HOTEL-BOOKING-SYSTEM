// Backend support for the frontend fixes (#30-#40).
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const h = require('./helpers');
const Booking = require('../src/models/Booking');
const Hotel = require('../src/models/Hotel');
const Service = require('../src/models/Service');
const Review = require('../src/models/Review');

before(h.start);
after(h.stop);
beforeEach(h.reset);

test('#34 search box matches a hotel name as well as a city', async () => {
  const o = await h.makeUser('hotel_admin');
  await h.makeHotel(o.user, { name: 'Taj Palace', location: { city: 'Mumbai' } });
  await h.makeHotel(o.user, { name: 'Sea View', location: { city: 'Goa' } });
  const byName = await h.api('GET', '/api/hotels?q=taj');
  assert.deepStrictEqual(byName.body.data.map((x) => x.name), ['Taj Palace']);
  const byCity = await h.api('GET', '/api/hotels?q=goa');
  assert.deepStrictEqual(byCity.body.data.map((x) => x.name), ['Sea View']);
  assert.strictEqual((await h.api('GET', '/api/hotels?q=zzz')).body.data.length, 0);
});

test('#40 featured hotels include a starting price', async () => {
  const o = await h.makeUser('hotel_admin');
  const hotel = await h.makeHotel(o.user, { isFeatured: true });
  await h.makeRoomType(hotel, { basePricePerNight: 3000 });
  await h.makeRoomType(hotel, { name: 'Cheap', basePricePerNight: 1800 });
  const r = await h.api('GET', '/api/hotels/featured');
  assert.strictEqual(r.body.data.length, 1);
  assert.strictEqual(r.body.data[0].fromPrice, 1800);
  assert.strictEqual(r.body.data[0].cheapestRoom, undefined);
});

test('#31 owners can list and edit their rooms and services, and nobody else can', async () => {
  const o = await h.makeUser('hotel_admin');
  const other = await h.makeUser('hotel_admin');
  const hotel = await h.makeHotel(o.user);
  const room = await h.makeRoomType(hotel, { isActive: false }); // inactive rooms must still be listed for the owner
  const svc = await Service.create({ hotel: hotel._id, name: 'Pickup', price: 100, pricingUnit: 'PER_BOOKING' });

  const rooms = await h.api('GET', `/api/hotel-admin/hotels/${hotel._id}/room-types`, { token: o.token });
  assert.strictEqual(rooms.status, 200);
  assert.strictEqual(rooms.body.data.length, 1);
  const svcs = await h.api('GET', `/api/hotel-admin/hotels/${hotel._id}/services`, { token: o.token });
  assert.strictEqual(svcs.body.data.length, 1);
  assert.strictEqual((await h.api('GET', `/api/hotel-admin/hotels/${hotel._id}/room-types`, { token: other.token })).status, 403);
  assert.strictEqual((await h.api('GET', `/api/hotel-admin/hotels/${hotel._id}/services`, { token: other.token })).status, 403);

  const upd = await h.api('PATCH', `/api/hotel-admin/services/${svc._id}`, { token: o.token, body: { price: 250, isActive: false, hotel: String(room._id) } });
  assert.strictEqual(upd.status, 200);
  const fresh = await Service.findById(svc._id);
  assert.strictEqual(fresh.price, 250);
  assert.strictEqual(fresh.isActive, false);
  assert.strictEqual(String(fresh.hotel), String(hotel._id));
  assert.strictEqual((await h.api('PATCH', `/api/hotel-admin/services/${svc._id}`, { token: other.token, body: { price: 1 } })).status, 403);
  assert.strictEqual((await h.api('PATCH', `/api/hotel-admin/services/${svc._id}`, { token: o.token, body: { price: -1 } })).status, 400);
});

test('#32 owner can fetch their property and cannot register a second one', async () => {
  const o = await h.makeUser('hotel_admin');
  assert.strictEqual((await h.api('GET', '/api/hotel-admin/my-hotel', { token: o.token })).body.data, null);
  const body = { name: 'Mine', location: { city: 'Goa' } };
  const first = await h.api('POST', '/api/hotel-admin/hotels', { token: o.token, body });
  assert.strictEqual(first.status, 201);
  assert.strictEqual((await h.api('POST', '/api/hotel-admin/hotels', { token: o.token, body })).status, 409);
  assert.strictEqual(await Hotel.countDocuments({ owner: o.user._id }), 1);
  const mine = await h.api('GET', '/api/hotel-admin/my-hotel', { token: o.token });
  assert.strictEqual(mine.body.data._id, first.body.data._id);
});

test('#30 my bookings tell the client which stays are already reviewed', async () => {
  const o = await h.makeUser('hotel_admin');
  const hotel = await h.makeHotel(o.user);
  const c = await h.makeUser();
  const mk = () => Booking.create({
    customer: c.user._id, hotel: hotel._id, status: 'confirmed',
    checkIn: new Date(Date.now() - 5 * 864e5), checkOut: new Date(Date.now() - 3 * 864e5), pricing: { grandTotal: 1 },
  });
  const a = await mk();
  const b = await mk();
  await Review.create({ hotel: hotel._id, customer: c.user._id, booking: a._id, rating: 5 });
  const r = await h.api('GET', '/api/bookings/my', { token: c.token });
  const flags = Object.fromEntries(r.body.data.map((x) => [x._id, x.reviewed]));
  assert.strictEqual(flags[String(a._id)], true);
  assert.strictEqual(flags[String(b._id)], false);
});

test('#33 a pending booking can be fetched again to resume payment', async () => {
  const o = await h.makeUser('hotel_admin');
  const hotel = await h.makeHotel(o.user);
  const room = await h.makeRoomType(hotel, { totalUnits: 3 });
  const c = await h.makeUser();
  const made = await h.api('POST', '/api/bookings', {
    token: c.token,
    body: { hotelId: String(hotel._id), checkIn: h.daysFromNow(5), checkOut: h.daysFromNow(7), guests: 1, rooms: [{ roomTypeId: String(room._id), quantity: 1 }] },
  });
  const got = await h.api('GET', `/api/bookings/${made.body.data.booking._id}`, { token: c.token });
  assert.strictEqual(got.status, 200);
  assert.strictEqual(got.body.data.booking.status, 'pending_payment');
  assert.ok(got.body.data.booking.expiresAt);
  assert.strictEqual(got.body.data.booking.hotel.name, 'Test Hotel');
  const pay = await h.api('POST', `/api/payments/${made.body.data.booking._id}/confirm`, { token: c.token });
  assert.strictEqual(pay.status, 200);
});

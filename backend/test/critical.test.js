const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const h = require('./helpers');
const Booking = require('../src/models/Booking');
const InventoryHold = require('../src/models/InventoryHold');
const RoomType = require('../src/models/RoomType');
const Hotel = require('../src/models/Hotel');
const { releaseExpiredHolds } = require('../src/modules/inventory-holds/hold.service');

before(h.start);
after(h.stop);
beforeEach(h.reset);

const dates = { checkIn: h.daysFromNow(10), checkOut: h.daysFromNow(12) };

async function setup(units = 1) {
  const owner = await h.makeUser('hotel_admin');
  const hotel = await h.makeHotel(owner.user);
  const room = await h.makeRoomType(hotel, { totalUnits: units });
  return { owner, hotel, room };
}
const bookingBody = (hotel, room, quantity = 1, extra = {}) => ({
  hotelId: String(hotel._id), ...dates, guests: 1, rooms: [{ roomTypeId: String(room._id), quantity }], ...extra,
});

test('#1 concurrent requests for the last room: exactly one succeeds', async () => {
  const { hotel, room } = await setup(1);
  const users = await Promise.all(Array.from({ length: 8 }, () => h.makeUser()));
  const results = await Promise.all(
    users.map((u) => h.api('POST', '/api/bookings', { token: u.token, body: bookingBody(hotel, room) }))
  );
  const ok = results.filter((r) => r.status === 201).length;
  assert.strictEqual(ok, 1, `expected 1 success, got ${ok}: ${results.map((r) => r.status)}`);
  assert.strictEqual(await InventoryHold.countDocuments({ status: 'active' }), 1);
});

test('#2 rejects negative / zero / fractional quantity and guests', async () => {
  const { hotel, room } = await setup(5);
  const { token } = await h.makeUser();
  for (const q of [-3, 0, 1.5, '2']) {
    const r = await h.api('POST', '/api/bookings', { token, body: bookingBody(hotel, room, q) });
    assert.strictEqual(r.status, 400, `quantity ${q}`);
  }
  const g = await h.api('POST', '/api/bookings', { token, body: bookingBody(hotel, room, 1, { guests: -2 }) });
  assert.strictEqual(g.status, 400);
  const s = await h.api('POST', '/api/bookings', {
    token,
    body: { ...bookingBody(hotel, room), rooms: [{ roomTypeId: String(room._id), quantity: 1, services: [{ serviceId: '1', quantity: -1 }] }] },
  });
  assert.strictEqual(s.status, 400);
  assert.strictEqual(await Booking.countDocuments(), 0);
});

test('#3 owner cannot set status, rating, review count or featured on their hotel', async () => {
  const { owner } = await h.makeUser('hotel_admin').then((o) => ({ owner: o }));
  const created = await h.api('POST', '/api/hotel-admin/hotels', {
    token: owner.token,
    body: { name: 'Mine', location: { city: 'Goa' }, status: 'approved', avgRating: 5, reviewCount: 99, isFeatured: true, owner: '000000000000000000000000' },
  });
  assert.strictEqual(created.status, 201);
  const hotel = await Hotel.findById(created.body.data._id);
  assert.strictEqual(hotel.status, 'pending');
  assert.strictEqual(hotel.avgRating, 0);
  assert.strictEqual(hotel.reviewCount, 0);
  assert.strictEqual(hotel.isFeatured, false);
  assert.strictEqual(String(hotel.owner), String(owner.user._id));

  const upd = await h.api('PATCH', `/api/hotel-admin/hotels/${hotel._id}`, {
    token: owner.token,
    body: { name: 'Renamed', status: 'approved', avgRating: 5, reviewCount: 10, isFeatured: true },
  });
  assert.strictEqual(upd.status, 200);
  const after = await Hotel.findById(hotel._id);
  assert.strictEqual(after.name, 'Renamed');
  assert.strictEqual(after.status, 'pending');
  assert.strictEqual(after.avgRating, 0);
  assert.strictEqual(after.isFeatured, false);
});

test('#4 owner cannot move a room type to another hotel', async () => {
  const { owner, hotel, room } = await setup(1);
  const other = await h.makeUser('hotel_admin');
  const otherHotel = await h.makeHotel(other.user);
  const r = await h.api('PATCH', `/api/hotel-admin/room-types/${room._id}`, {
    token: owner.token, body: { hotel: String(otherHotel._id), name: 'New name', holdVersion: 99 },
  });
  assert.strictEqual(r.status, 200);
  const rt = await RoomType.findById(room._id);
  assert.strictEqual(String(rt.hotel), String(hotel._id));
  assert.strictEqual(rt.name, 'New name');
  assert.notStrictEqual(rt.holdVersion, 99);
});

test('#5 unpaid booking expires after its hold lapses and frees the room', async () => {
  const { hotel, room } = await setup(1);
  const a = await h.makeUser();
  const b = await h.makeUser();
  const r = await h.api('POST', '/api/bookings', { token: a.token, body: bookingBody(hotel, room) });
  assert.strictEqual(r.status, 201);
  const id = r.body.data.booking._id;
  // lapse the hold
  const past = new Date(Date.now() - 1000);
  await InventoryHold.updateMany({}, { expiresAt: past });
  await Booking.updateOne({ _id: id }, { expiresAt: past });
  await releaseExpiredHolds();
  assert.strictEqual((await Booking.findById(id)).status, 'expired');
  const second = await h.api('POST', '/api/bookings', { token: b.token, body: bookingBody(hotel, room) });
  assert.strictEqual(second.status, 201);
});

test('#6 booking cannot be paid after its hold expired', async () => {
  const { hotel, room } = await setup(1);
  const a = await h.makeUser();
  const r = await h.api('POST', '/api/bookings', { token: a.token, body: bookingBody(hotel, room) });
  const id = r.body.data.booking._id;
  const past = new Date(Date.now() - 1000);
  await InventoryHold.updateMany({}, { expiresAt: past });
  await Booking.updateOne({ _id: id }, { expiresAt: past });
  const pay = await h.api('POST', `/api/payments/${id}/confirm`, { token: a.token, body: {} });
  assert.strictEqual(pay.status, 409);
  assert.strictEqual((await Booking.findById(id)).status, 'expired');
  // and a live booking can still be paid
  const r2 = await h.api('POST', '/api/bookings', { token: a.token, body: bookingBody(hotel, room) });
  const ok = await h.api('POST', `/api/payments/${r2.body.data.booking._id}/confirm`, { token: a.token, body: {} });
  assert.strictEqual(ok.status, 200);
  assert.strictEqual((await Booking.findById(r2.body.data.booking._id)).status, 'confirmed');
});

const RoomType = require('../../models/RoomType');
const BookingRoom = require('../../models/BookingRoom');
const Booking = require('../../models/Booking');
const InventoryHold = require('../../models/InventoryHold');

/**
 * Computes how many units of a room type are free for a given date range.
 * "Free" = totalUnits - (confirmed/pending bookings overlapping the range)
 *                     - (active, unexpired holds overlapping the range)
 *
 * Date-range overlap rule: two ranges [aIn, aOut) and [bIn, bOut) overlap if
 * aIn < bOut AND aOut > bIn (standard half-open interval overlap - a checkout
 * on the same day as another's checkin does NOT count as a conflict).
 */
async function getAvailableUnits(roomTypeId, checkIn, checkOut, session = null) {
  const roomType = await RoomType.findById(roomTypeId).session(session);
  if (!roomType) throw new Error('Room type not found');

  const overlapQuery = { checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn } };

  // sum quantities booked in overlapping, non-cancelled bookings for this room type
  const bookedRooms = await BookingRoom.find({ roomType: roomTypeId })
    .populate({
      path: 'booking',
      match: { status: { $in: ['pending_payment', 'confirmed'] }, ...overlapQuery },
    })
    .session(session);

  const bookedUnits = bookedRooms
    .filter((br) => br.booking) // populate match filters out non-matching bookings to null
    .reduce((sum, br) => sum + br.quantity, 0);

  // sum quantities in active, unexpired holds for this room type
  const activeHolds = await InventoryHold.find({
    roomType: roomTypeId,
    status: 'active',
    expiresAt: { $gt: new Date() },
    ...overlapQuery,
  }).session(session);

  const heldUnits = activeHolds.reduce((sum, h) => sum + h.quantity, 0);

  return Math.max(0, roomType.totalUnits - bookedUnits - heldUnits);
}

module.exports = { getAvailableUnits };

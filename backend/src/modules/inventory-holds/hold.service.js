const mongoose = require('mongoose');
const InventoryHold = require('../../models/InventoryHold');
const RoomType = require('../../models/RoomType');
const Booking = require('../../models/Booking');
const ApiError = require('../../utils/ApiError');
const { inventoryHoldMinutes } = require('../../config');
const { getAvailableUnits } = require('./availability.service');

/**
 * Atomically checks availability and creates a hold, inside a transaction.
 * This is what prevents the double-booking race condition (spec section 18):
 * two concurrent requests for the last room will serialize on the transaction,
 * and only one will see enough availability to succeed.
 *
 * NOTE: requires MongoDB running as a replica set (transactions need it).
 * For a standalone dev Mongo instance without transaction support, this
 * falls back to a best-effort non-transactional check (see catch block).
 */
async function createHold({ roomTypeId, quantity, checkIn, checkOut, customerId }) {
  const session = await mongoose.startSession();
  let hold;

  try {
    await session.withTransaction(async () => {
      // Write to a shared document so two concurrent transactions for the same
      // room type conflict (WriteConflict) and one retries against fresh data.
      // Without this, both only read and both see the last room as free.
      await RoomType.updateOne({ _id: roomTypeId }, { $inc: { holdVersion: 1 } }, { session });
      const available = await getAvailableUnits(roomTypeId, checkIn, checkOut, session);
      if (available < quantity) {
        throw new ApiError(409, `Only ${available} room(s) left for these dates`);
      }

      const expiresAt = new Date(Date.now() + inventoryHoldMinutes * 60 * 1000);
      const docs = await InventoryHold.create(
        [{ roomType: roomTypeId, quantity, checkIn, checkOut, customer: customerId, expiresAt, status: 'active' }],
        { session }
      );
      hold = docs[0];
    });
  } catch (err) {
    // Transactions aren't supported on a standalone (non-replica-set) mongod.
    // Fall back to a best-effort check so local dev without replica sets still works.
    if (err.message && err.message.includes('Transaction numbers')) {
      const available = await getAvailableUnits(roomTypeId, checkIn, checkOut);
      if (available < quantity) throw new ApiError(409, `Only ${available} room(s) left for these dates`);
      const expiresAt = new Date(Date.now() + inventoryHoldMinutes * 60 * 1000);
      hold = await InventoryHold.create({
        roomType: roomTypeId, quantity, checkIn, checkOut, customer: customerId, expiresAt, status: 'active',
      });
    } else {
      throw err;
    }
  } finally {
    await session.endSession();
  }

  return hold;
}

async function releaseHold(holdId) {
  await InventoryHold.findByIdAndUpdate(holdId, { status: 'released' });
}

async function convertHold(holdId) {
  await InventoryHold.findByIdAndUpdate(holdId, { status: 'converted' });
}

/**
 * Sweeper for holds whose expiresAt has passed but the TTL index hasn't
 * fired yet (Mongo's TTL monitor runs ~ every 60s). Called on an interval
 * from server.js. Cheap and idempotent.
 */
async function releaseExpiredHolds() {
  const now = new Date();
  await InventoryHold.updateMany({ status: 'active', expiresAt: { $lte: now } }, { $set: { status: 'released' } });
  // an unpaid booking whose hold lapsed must stop blocking/looking alive
  await Booking.updateMany(
    { status: 'pending_payment', expiresAt: { $lte: now } },
    { $set: { status: 'expired' } }
  );
  // a confirmed stay whose check-out date has passed is completed
  await Booking.updateMany({ status: 'confirmed', checkOut: { $lte: now } }, { $set: { status: 'completed' } });
}

module.exports = { createHold, releaseHold, convertHold, releaseExpiredHolds };

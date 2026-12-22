const crypto = require('crypto');
const Booking = require('../../models/Booking');
const Payment = require('../../models/Payment');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const InventoryHold = require('../../models/InventoryHold');
const { releaseHold } = require('../inventory-holds/hold.service');

/**
 * POST /api/payments/:bookingId/confirm
 * Mock payment confirmation endpoint standing in for a real gateway webhook.
 * Idempotent: a duplicate confirm call with the same gatewayReference will
 * not double-charge or double-confirm (unique index on gatewayReference).
 *
 * On success: booking -> 'confirmed', holds -> 'converted' (so they stop
 * being releasable but availability math still excludes their dates via
 * the booking itself now being 'confirmed').
 */
const confirmPayment = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (String(booking.customer) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized to pay for this booking');
  }
  if (booking.status !== 'pending_payment') {
    throw new ApiError(400, `Booking is not awaiting payment (status: ${booking.status})`);
  }

  const gatewayReference = req.body.gatewayReference || `mock_${crypto.randomUUID()}`;
  const existing = await Payment.findOne({ gatewayReference });
  if (existing) {
    return res.json({ success: true, data: { payment: existing, booking }, note: 'idempotent replay' });
  }

  // The booking can only be paid while every one of its holds is still live.
  // Convert them atomically: if any lapsed, nothing is charged and the
  // booking is expired so it stops blocking the room.
  const holdIds = booking.inventoryHolds || [];
  const now = new Date();
  const expired = (booking.expiresAt && booking.expiresAt <= now);
  const converted = expired
    ? { modifiedCount: -1 }
    : await InventoryHold.updateMany(
        { _id: { $in: holdIds }, status: 'active', expiresAt: { $gt: now } },
        { $set: { status: 'converted' } }
      );
  if (expired || converted.modifiedCount !== holdIds.length) {
    // free every hold, then expire the booking
    await Promise.all(holdIds.map((id) => releaseHold(id)));
    booking.status = 'expired';
    await booking.save();
    throw new ApiError(409, 'Your reservation hold has expired. Please book again.');
  }

  // simulate gateway call - always "succeeds" for this mock
  const payment = await Payment.create({
    booking: booking._id,
    amount: booking.pricing.grandTotal,
    status: 'success',
    gatewayReference,
    method: 'mock',
  });

  booking.status = 'confirmed';
  booking.expiresAt = undefined;
  await booking.save();

  res.json({ success: true, data: { payment, booking } });
});

module.exports = { confirmPayment };

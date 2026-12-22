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
 * Idempotent: repeating the call for an already-paid booking returns the
 * existing payment; a unique partial index allows one successful payment
 * per booking even under concurrent requests.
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
  // Retrying a payment that already went through is a harmless replay.
  const paid = await Payment.findOne({ booking: booking._id, status: 'success' });
  if (paid) {
    return res.json({ success: true, data: { payment: paid, booking }, note: 'idempotent replay' });
  }
  if (booking.status !== 'pending_payment') {
    throw new ApiError(400, `Booking is not awaiting payment (status: ${booking.status})`);
  }

  // The gateway reference is always generated server-side: a client-supplied
  // value could collide with (and return) another booking's payment.
  const gatewayReference = `mock_${crypto.randomUUID()}`;

  // Claim the booking by inserting its payment first. A partial unique index
  // allows only one successful payment per booking, so of two concurrent
  // confirms exactly one proceeds and the other gets the winner's payment.
  let payment;
  try {
    payment = await Payment.create({
      booking: booking._id,
      amount: booking.pricing.grandTotal,
      status: 'success',
      gatewayReference,
      method: 'mock',
    });
  } catch (err) {
    if (err.code === 11000) {
      const winner = await Payment.findOne({ booking: booking._id, status: 'success' });
      const fresh = await Booking.findById(booking._id);
      return res.json({ success: true, data: { payment: winner, booking: fresh }, note: 'idempotent replay' });
    }
    throw err;
  }

  // The booking can only be paid while every one of its holds is still live.
  const holdIds = booking.inventoryHolds || [];
  const now = new Date();
  const expired = booking.expiresAt && booking.expiresAt <= now;
  const converted = expired
    ? { modifiedCount: -1 }
    : await InventoryHold.updateMany(
        { _id: { $in: holdIds }, status: 'active', expiresAt: { $gt: now } },
        { $set: { status: 'converted' } }
      );
  if (expired || converted.modifiedCount !== holdIds.length) {
    // nothing was charged: void the payment, free every hold, expire the booking
    payment.status = 'failed';
    await payment.save();
    await Promise.all(holdIds.map((id) => releaseHold(id)));
    booking.status = 'expired';
    booking.expiresAt = undefined;
    await booking.save();
    throw new ApiError(409, 'Your reservation hold has expired. Please book again.');
  }

  booking.status = 'confirmed';
  booking.expiresAt = undefined;
  await booking.save();

  res.json({ success: true, data: { payment, booking } });
});

module.exports = { confirmPayment };

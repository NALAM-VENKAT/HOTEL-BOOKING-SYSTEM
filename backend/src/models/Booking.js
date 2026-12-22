const mongoose = require('mongoose');

// Booking is the parent record. It can contain MULTIPLE BookingRoom children
// (multi-room booking requirement, section 14).
const bookingSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },

    checkIn: { type: Date, required: true },
    checkOut: { type: Date, required: true },
    guests: { type: Number, required: true, default: 1, min: 1 },

    // price breakdown (section 16 - booking review summary)
    pricing: {
      roomsTotal: { type: Number, required: true, default: 0 },
      servicesTotal: { type: Number, required: true, default: 0 },
      taxes: { type: Number, required: true, default: 0 },
      grandTotal: { type: Number, required: true, default: 0 },
    },

    status: {
      type: String,
      enum: ['pending_payment', 'confirmed', 'cancelled', 'expired', 'completed'],
      default: 'pending_payment',
      index: true,
    },

    // links the booking to the temporary inventory holds that protected it
    // (one hold per room line, since a booking can span multiple room types)
    // when the unpaid booking's holds lapse; null once paid/cancelled
    expiresAt: { type: Date, index: true },

    inventoryHolds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'InventoryHold' }],

    cancellation: {
      cancelledAt: Date,
      reason: String,
      refundAmount: Number,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);

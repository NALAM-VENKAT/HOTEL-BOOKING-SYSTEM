const mongoose = require('mongoose');

// Child of Booking. One document per room-type line item in a booking.
// Booking -> [BookingRoom, BookingRoom, ...] -> each references a RoomType
const bookingRoomSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    roomType: { type: mongoose.Schema.Types.ObjectId, ref: 'RoomType', required: true },
    quantity: { type: Number, required: true, default: 1, min: 1 }, // e.g. 2x Deluxe King
    pricePerNight: { type: Number, required: true }, // snapshot at booking time
    nights: { type: Number, required: true },
    subtotal: { type: Number, required: true },

    // services attached to this specific room line (e.g. extra bed for Room 2)
    services: [
      {
        service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
        quantity: { type: Number, default: 1, min: 1 },
        unitPrice: Number,
        subtotal: Number,
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('BookingRoom', bookingRoomSchema);

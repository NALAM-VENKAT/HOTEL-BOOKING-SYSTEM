const mongoose = require('mongoose');

// Temporary hold to prevent the race condition described in section 18.
// While a hold is 'active' and unexpired, its quantity counts against
// availability, the same as a confirmed booking would.
const inventoryHoldSchema = new mongoose.Schema(
  {
    roomType: { type: mongoose.Schema.Types.ObjectId, ref: 'RoomType', required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['active', 'released', 'converted'], // converted = became a confirmed booking
      default: 'active',
      index: true,
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// TTL-ish cleanup safety net (Mongo checks ~ every 60s); logic also filters
// on expiresAt explicitly wherever availability is computed, so correctness
// never depends on this index alone.
inventoryHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('InventoryHold', inventoryHoldSchema);

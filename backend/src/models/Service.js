const mongoose = require('mongoose');

// Additional services with different billing units (section 15 of the spec)
const serviceSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
    name: { type: String, required: true }, // Airport Pickup, Breakfast, Extra Bed...
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    pricingUnit: {
      type: String,
      enum: ['PER_BOOKING', 'PER_ROOM', 'PER_GUEST', 'PER_NIGHT', 'PER_ROOM_PER_NIGHT'],
      required: true,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Service', serviceSchema);

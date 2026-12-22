const mongoose = require('mongoose');

// A RoomType represents a category of room in a hotel (e.g. "Deluxe King")
// with a fixed inventory count. We don't track individual physical rooms -
// just how many units of this type exist, which is enough for availability math.
const roomTypeSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
    name: { type: String, required: true, trim: true }, // "Deluxe King Room"
    description: { type: String, default: '' },
    bedType: {
      type: String,
      enum: ['Single', 'Double', 'Queen', 'King', 'Twin'],
      default: 'Double',
    },
    maxOccupancy: { type: Number, default: 2, min: 1 },
    basePricePerNight: { type: Number, required: true, min: 0 },
    totalUnits: { type: Number, required: true, default: 1, min: 0, validate: { validator: Number.isInteger, message: 'totalUnits must be a whole number' } }, // total rooms of this type
    features: [{ type: String }], // AC, Balcony, Bathtub, Kitchen, Work Desk
    images: [{ type: String }],
    isActive: { type: Boolean, default: true },
    holdVersion: { type: Number, default: 0 }, // bumped by every hold; forces concurrent holds to conflict
  },
  { timestamps: true }
);

module.exports = mongoose.model('RoomType', roomTypeSchema);

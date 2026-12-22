const mongoose = require('mongoose');

const hotelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    location: {
      city: { type: String, required: true, index: true },
      address: { type: String, default: '' },
      lat: Number,
      lng: Number,
    },

    images: [{ type: String }],
    amenities: [{ type: String }], // e.g. Wi-Fi, Parking, Pool, Gym, Spa
    starRating: { type: Number, min: 1, max: 5, default: 3 },

    policies: {
      checkInTime: { type: String, default: '14:00' }, // 2 PM
      checkOutTime: { type: String, default: '11:00' }, // 11 AM
      cancellationPolicy: { type: String, default: 'Free cancellation up to 24 hours before check-in' },
    },

    // status lifecycle for platform-admin approval flow
    status: {
      type: String,
      enum: ['pending', 'approved', 'suspended', 'rejected'],
      default: 'pending',
    },

    isFeatured: { type: Boolean, default: false }, // admin-curated popularity
    avgRating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

hotelSchema.index({ name: 'text', 'location.city': 'text' });

module.exports = mongoose.model('Hotel', hotelSchema);

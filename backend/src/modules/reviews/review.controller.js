const Review = require('../../models/Review');
const Booking = require('../../models/Booking');
const Hotel = require('../../models/Hotel');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');

/** GET /api/hotels/:hotelId/reviews */
const getHotelReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ hotel: req.params.hotelId, status: 'visible' })
    .populate('customer', 'name')
    .sort('-createdAt');
  res.json({ success: true, data: reviews });
});

/**
 * POST /api/hotels/:hotelId/reviews
 * Only allowed for a completed/confirmed stay the customer actually booked.
 */
const createReview = asyncHandler(async (req, res) => {
  const { bookingId, rating, comment } = req.body;
  if (!bookingId || !rating) throw new ApiError(400, 'bookingId and rating are required');

  const booking = await Booking.findById(bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (String(booking.customer) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only review your own bookings');
  }
  if (String(booking.hotel) !== String(req.params.hotelId)) {
    throw new ApiError(400, 'Booking does not belong to this hotel');
  }
  if (!['confirmed', 'completed'].includes(booking.status)) {
    throw new ApiError(400, 'You can only review confirmed or completed stays');
  }

  const review = await Review.create({
    hotel: req.params.hotelId,
    customer: req.user._id,
    booking: bookingId,
    rating,
    comment,
  });

  // recompute hotel's aggregate rating
  const stats = await Review.aggregate([
    { $match: { hotel: booking.hotel, status: 'visible' } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  if (stats.length) {
    await Hotel.findByIdAndUpdate(booking.hotel, {
      avgRating: Math.round(stats[0].avg * 10) / 10,
      reviewCount: stats[0].count,
    });
  }

  res.status(201).json({ success: true, data: review });
});

module.exports = { getHotelReviews, createReview };

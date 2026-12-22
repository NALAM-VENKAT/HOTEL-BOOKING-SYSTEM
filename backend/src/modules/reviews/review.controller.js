const Review = require('../../models/Review');
const Booking = require('../../models/Booking');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { recalcHotelRating } = require('./rating.service');
const { requireApprovedHotel } = require('../../utils/hotelAccess');
const mongoose = require('mongoose');

/** GET /api/hotels/:hotelId/reviews */
const getHotelReviews = asyncHandler(async (req, res) => {
  await requireApprovedHotel(req.params.hotelId);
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
  if (!bookingId || rating === undefined) throw new ApiError(400, 'bookingId and rating are required');
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ApiError(400, 'rating must be a whole number from 1 to 5');
  }
  if (!mongoose.isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid bookingId');

  const booking = await Booking.findById(bookingId);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (String(booking.customer) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only review your own bookings');
  }
  if (String(booking.hotel) !== String(req.params.hotelId)) {
    throw new ApiError(400, 'Booking does not belong to this hotel');
  }
  const stayEnded = booking.checkOut.getTime() <= Date.now();
  if (!['confirmed', 'completed'].includes(booking.status) || !stayEnded) {
    throw new ApiError(400, 'You can only review a stay after it has ended');
  }

  if (await Review.exists({ booking: booking._id })) {
    throw new ApiError(409, 'You have already reviewed this stay');
  }

  const review = await Review.create({
    hotel: req.params.hotelId,
    customer: req.user._id,
    booking: bookingId,
    rating,
    comment,
  });

  await recalcHotelRating(booking.hotel);

  res.status(201).json({ success: true, data: review });
});

module.exports = { getHotelReviews, createReview };

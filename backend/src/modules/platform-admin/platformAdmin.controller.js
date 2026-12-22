const Hotel = require('../../models/Hotel');
const User = require('../../models/User');
const Booking = require('../../models/Booking');
const Review = require('../../models/Review');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { recalcHotelRating } = require('../reviews/rating.service');

/** GET /api/platform-admin/hotels?status=pending - hotel approval queue */
const listHotels = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const hotels = await Hotel.find(filter).populate('owner', 'name email').sort('-createdAt');
  res.json({ success: true, data: hotels });
});

const setHotelStatus = asyncHandler(async (req, res) => {
  const { status } = req.body; // approved | suspended | rejected
  if (!['approved', 'suspended', 'rejected', 'pending'].includes(status)) {
    throw new ApiError(400, 'Invalid status');
  }
  const hotel = await Hotel.findByIdAndUpdate(req.params.hotelId, { status }, { new: true });
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  res.json({ success: true, data: hotel });
});

const setHotelFeatured = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findByIdAndUpdate(
    req.params.hotelId,
    { isFeatured: !!req.body.isFeatured },
    { new: true }
  );
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  res.json({ success: true, data: hotel });
});

const listUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  const users = await User.find(filter).select('-password').sort('-createdAt');
  res.json({ success: true, data: users });
});

const setUserActive = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.params.userId, { isActive: !!req.body.isActive }, { new: true });
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, data: user });
});

/** moderate a review (flag/remove) */
const moderateReview = asyncHandler(async (req, res) => {
  const { status } = req.body; // visible | flagged | removed
  if (!['visible', 'flagged', 'removed'].includes(status)) throw new ApiError(400, 'Invalid status');
  const review = await Review.findByIdAndUpdate(req.params.reviewId, { status }, { new: true });
  if (!review) throw new ApiError(404, 'Review not found');
  await recalcHotelRating(review.hotel);
  res.json({ success: true, data: review });
});

/** platform-wide revenue report */
const getPlatformReport = asyncHandler(async (req, res) => {
  const [revenue] = await Booking.aggregate([
    { $match: { status: { $in: ['confirmed', 'completed'] } } },
    { $group: { _id: null, totalRevenue: { $sum: '$pricing.grandTotal' }, totalBookings: { $sum: 1 } } },
  ]);
  const hotelCounts = await Hotel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
  const userCount = await User.countDocuments({ role: 'customer' });

  res.json({
    success: true,
    data: {
      totalRevenue: revenue?.totalRevenue || 0,
      totalBookings: revenue?.totalBookings || 0,
      hotelsByStatus: hotelCounts.reduce((acc, h) => ({ ...acc, [h._id]: h.count }), {}),
      totalCustomers: userCount,
    },
  });
});

module.exports = {
  listHotels,
  setHotelStatus,
  setHotelFeatured,
  listUsers,
  setUserActive,
  moderateReview,
  getPlatformReport,
};

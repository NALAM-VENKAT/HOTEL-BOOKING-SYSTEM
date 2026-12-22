const Hotel = require('../../models/Hotel');
const RoomType = require('../../models/RoomType');
const Service = require('../../models/Service');
const Booking = require('../../models/Booking');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');

/** POST /api/hotel-admin/hotels - register a new property (goes to 'pending' for platform-admin approval) */
const registerHotel = asyncHandler(async (req, res) => {
  const hotel = await Hotel.create({ ...req.body, owner: req.user._id, status: 'pending' });
  req.user.managedHotel = hotel._id;
  await req.user.save();
  res.status(201).json({ success: true, data: hotel });
});

function assertOwnsHotel(hotel, user) {
  if (String(hotel.owner) !== String(user._id)) {
    throw new ApiError(403, 'You do not manage this hotel');
  }
}

const updateHotel = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  assertOwnsHotel(hotel, req.user);
  Object.assign(hotel, req.body);
  await hotel.save();
  res.json({ success: true, data: hotel });
});

const addRoomType = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  assertOwnsHotel(hotel, req.user);
  const roomType = await RoomType.create({ ...req.body, hotel: hotel._id });
  res.status(201).json({ success: true, data: roomType });
});

const updateRoomType = asyncHandler(async (req, res) => {
  const roomType = await RoomType.findById(req.params.roomTypeId).populate('hotel');
  if (!roomType) throw new ApiError(404, 'Room type not found');
  assertOwnsHotel(roomType.hotel, req.user);
  Object.assign(roomType, req.body);
  await roomType.save();
  res.json({ success: true, data: roomType });
});

const addService = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  assertOwnsHotel(hotel, req.user);
  const service = await Service.create({ ...req.body, hotel: hotel._id });
  res.status(201).json({ success: true, data: service });
});

/** GET /api/hotel-admin/hotels/:hotelId/bookings - manage bookings for this property */
const getHotelBookings = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  assertOwnsHotel(hotel, req.user);
  const bookings = await Booking.find({ hotel: hotel._id }).populate('customer', 'name email').sort('-createdAt');
  res.json({ success: true, data: bookings });
});

/** GET /api/hotel-admin/hotels/:hotelId/analytics - simple revenue/occupancy snapshot */
const getHotelAnalytics = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  assertOwnsHotel(hotel, req.user);

  const [revenue] = await Booking.aggregate([
    { $match: { hotel: hotel._id, status: { $in: ['confirmed', 'completed'] } } },
    { $group: { _id: null, totalRevenue: { $sum: '$pricing.grandTotal' }, totalBookings: { $sum: 1 } } },
  ]);

  res.json({
    success: true,
    data: {
      totalRevenue: revenue?.totalRevenue || 0,
      totalBookings: revenue?.totalBookings || 0,
      avgRating: hotel.avgRating,
      reviewCount: hotel.reviewCount,
    },
  });
});

module.exports = {
  registerHotel,
  updateHotel,
  addRoomType,
  updateRoomType,
  addService,
  getHotelBookings,
  getHotelAnalytics,
};

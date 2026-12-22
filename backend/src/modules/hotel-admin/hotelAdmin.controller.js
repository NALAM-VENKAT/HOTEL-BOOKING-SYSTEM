const Hotel = require('../../models/Hotel');
const RoomType = require('../../models/RoomType');
const Service = require('../../models/Service');
const Booking = require('../../models/Booking');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');

/** POST /api/hotel-admin/hotels - register a new property (goes to 'pending' for platform-admin approval) */
const registerHotel = asyncHandler(async (req, res) => {
  // one property per owner account; repeating the request must not create duplicates
  if (await Hotel.exists({ owner: req.user._id })) {
    throw new ApiError(409, 'You have already registered a property');
  }
  const hotel = await Hotel.create({ ...hotelInput(req.body), owner: req.user._id, status: 'pending' });
  req.user.managedHotel = hotel._id;
  await req.user.save();
  res.status(201).json({ success: true, data: hotel });
});

// Owners may only touch these fields. Everything else (status, avgRating,
// reviewCount, isFeatured, owner, hotel) is controlled by the platform.
function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj && obj[k] !== undefined) out[k] = obj[k];
  return out;
}
const HOTEL_FIELDS = ['name', 'description', 'images', 'amenities', 'starRating'];
function hotelInput(body) {
  const data = pick(body, HOTEL_FIELDS);
  if (body.location && typeof body.location === 'object') {
    data.location = pick(body.location, ['city', 'address', 'lat', 'lng']);
  }
  if (body.policies && typeof body.policies === 'object') {
    data.policies = pick(body.policies, ['checkInTime', 'checkOutTime', 'cancellationPolicy']);
  }
  return data;
}
const ROOM_FIELDS = ['name', 'description', 'bedType', 'maxOccupancy', 'basePricePerNight', 'totalUnits', 'features', 'images', 'isActive'];
const SERVICE_FIELDS = ['name', 'description', 'price', 'pricingUnit', 'isActive'];

/** GET /api/hotel-admin/my-hotel - the property this owner manages (or null) */
const getMyHotel = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findOne({ owner: req.user._id }).sort('createdAt');
  res.json({ success: true, data: hotel });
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
  const data = hotelInput(req.body);
  if (data.location) data.location = { ...hotel.location.toObject(), ...data.location };
  if (data.policies) data.policies = { ...hotel.policies.toObject(), ...data.policies };
  Object.assign(hotel, data);
  await hotel.save();
  res.json({ success: true, data: hotel });
});

const addRoomType = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  assertOwnsHotel(hotel, req.user);
  const roomType = await RoomType.create({ ...pick(req.body, ROOM_FIELDS), hotel: hotel._id });
  res.status(201).json({ success: true, data: roomType });
});

const updateRoomType = asyncHandler(async (req, res) => {
  const roomType = await RoomType.findById(req.params.roomTypeId).populate('hotel');
  if (!roomType) throw new ApiError(404, 'Room type not found');
  assertOwnsHotel(roomType.hotel, req.user);
  Object.assign(roomType, pick(req.body, ROOM_FIELDS));
  await roomType.save();
  res.json({ success: true, data: roomType });
});

const listRoomTypes = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  assertOwnsHotel(hotel, req.user);
  res.json({ success: true, data: await RoomType.find({ hotel: hotel._id }).sort('createdAt') });
});

const listServices = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  assertOwnsHotel(hotel, req.user);
  res.json({ success: true, data: await Service.find({ hotel: hotel._id }).sort('createdAt') });
});

const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.serviceId).populate('hotel');
  if (!service) throw new ApiError(404, 'Service not found');
  assertOwnsHotel(service.hotel, req.user);
  Object.assign(service, pick(req.body, SERVICE_FIELDS));
  await service.save();
  res.json({ success: true, data: service });
});

const addService = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.hotelId);
  if (!hotel) throw new ApiError(404, 'Hotel not found');
  assertOwnsHotel(hotel, req.user);
  const service = await Service.create({ ...pick(req.body, SERVICE_FIELDS), hotel: hotel._id });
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
  getMyHotel,
  listRoomTypes,
  listServices,
  updateService,
  registerHotel,
  updateHotel,
  addRoomType,
  updateRoomType,
  addService,
  getHotelBookings,
  getHotelAnalytics,
};

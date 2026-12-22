const Service = require('../../models/Service');
const asyncHandler = require('../../utils/asyncHandler');
const { requireApprovedHotel } = require('../../utils/hotelAccess');

/** GET /api/hotels/:hotelId/services - additional services for a hotel (section 15) */
const getHotelServices = asyncHandler(async (req, res) => {
  await requireApprovedHotel(req.params.hotelId);
  const services = await Service.find({ hotel: req.params.hotelId, isActive: true });
  res.json({ success: true, data: services });
});

module.exports = { getHotelServices };

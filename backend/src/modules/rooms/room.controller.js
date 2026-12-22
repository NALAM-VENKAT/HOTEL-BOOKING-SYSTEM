const RoomType = require('../../models/RoomType');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { requireApprovedHotel } = require('../../utils/hotelAccess');
const { parseStayDates } = require('../../utils/dates');
const { getAvailableUnits } = require('../inventory-holds/availability.service');

/**
 * GET /api/hotels/:hotelId/rooms/availability?checkIn=...&checkOut=...
 * Returns each room type with how many units are actually bookable for the
 * given dates (spec section 13) - never exposes raw totalUnits to the client.
 */
const getAvailableRooms = asyncHandler(async (req, res) => {
  const { checkIn, checkOut } = req.query;
  if (!checkIn || !checkOut) throw new ApiError(400, 'checkIn and checkOut are required');
  const stay = parseStayDates(checkIn, checkOut);
  await requireApprovedHotel(req.params.hotelId);

  const roomTypes = await RoomType.find({ hotel: req.params.hotelId, isActive: true });

  const results = await Promise.all(
    roomTypes.map(async (rt) => {
      const available = await getAvailableUnits(rt._id, stay.checkIn, stay.checkOut);
      return {
        _id: rt._id,
        name: rt.name,
        description: rt.description,
        bedType: rt.bedType,
        maxOccupancy: rt.maxOccupancy,
        basePricePerNight: rt.basePricePerNight,
        features: rt.features,
        images: rt.images,
        availableUnits: available,
        // soft urgency messaging only when stock is genuinely low (section 13)
        lowStock: available > 0 && available <= 3,
      };
    })
  );

  res.json({ success: true, data: results.filter((r) => r.availableUnits > 0 || true) });
});

module.exports = { getAvailableRooms };

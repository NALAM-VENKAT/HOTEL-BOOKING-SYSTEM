const Hotel = require('../../models/Hotel');
const RoomType = require('../../models/RoomType');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');

/**
 * GET /api/hotels?city=Hyderabad&minPrice=2000&maxPrice=5000&minRating=4
 *                  &amenities=Pool,WiFi&sort=price_asc&page=1&limit=10
 *
 * Search + filter + sort (spec sections 9, 10, 11). Price filtering is done
 * against RoomType.basePricePerNight of the hotel's cheapest room, computed
 * via a lookup aggregation so filters on price/amenities/rating all combine.
 */
const searchHotels = asyncHandler(async (req, res) => {
  const { city, minPrice, maxPrice, minRating, amenities, sort, page = 1, limit = 10 } = req.query;

  const match = { status: 'approved' };
  if (city) match['location.city'] = new RegExp(city, 'i');
  if (minRating) match.avgRating = { $gte: Number(minRating) };
  if (amenities) {
    const list = amenities.split(',').map((a) => a.trim());
    match.amenities = { $all: list };
  }

  const pipeline = [
    { $match: match },
    {
      $lookup: {
        from: 'roomtypes',
        let: { hotelId: '$_id' },
        pipeline: [
          { $match: { $expr: { $and: [{ $eq: ['$hotel', '$$hotelId'] }, { $eq: ['$isActive', true] }] } } },
          { $sort: { basePricePerNight: 1 } },
          { $limit: 1 },
        ],
        as: 'cheapestRoom',
      },
    },
    { $addFields: { fromPrice: { $ifNull: [{ $arrayElemAt: ['$cheapestRoom.basePricePerNight', 0] }, null] } } },
  ];

  if (minPrice || maxPrice) {
    const priceMatch = {};
    if (minPrice) priceMatch.$gte = Number(minPrice);
    if (maxPrice) priceMatch.$lte = Number(maxPrice);
    pipeline.push({ $match: { fromPrice: priceMatch } });
  }

  const sortMap = {
    price_asc: { fromPrice: 1 },
    price_desc: { fromPrice: -1 },
    rating_desc: { avgRating: -1 },
    popular: { reviewCount: -1 },
  };
  pipeline.push({ $sort: sortMap[sort] || { isFeatured: -1, avgRating: -1 } });

  pipeline.push({ $skip: (Number(page) - 1) * Number(limit) }, { $limit: Number(limit) });
  pipeline.push({ $project: { cheapestRoom: 0 } });

  const hotels = await Hotel.aggregate(pipeline);
  res.json({ success: true, data: hotels, page: Number(page), limit: Number(limit) });
});

/** GET /api/hotels/featured - admin-curated + top-rated destinations for homepage */
const getFeaturedHotels = asyncHandler(async (req, res) => {
  const hotels = await Hotel.find({ status: 'approved', isFeatured: true }).limit(8);
  res.json({ success: true, data: hotels });
});

/** GET /api/hotels/destinations - distinct cities for homepage discovery + autocomplete */
const getPopularDestinations = asyncHandler(async (req, res) => {
  const cities = await Hotel.aggregate([
    { $match: { status: 'approved' } },
    { $group: { _id: '$location.city', hotelCount: { $sum: 1 } } },
    { $sort: { hotelCount: -1 } },
    { $limit: 10 },
  ]);
  res.json({ success: true, data: cities.map((c) => ({ city: c._id, hotelCount: c.hotelCount })) });
});

/** GET /api/hotels/autocomplete?q=Hyd - typeahead across destinations + hotel names (section 6) */
const autocomplete = asyncHandler(async (req, res) => {
  const q = req.query.q || '';
  if (q.length < 2) return res.json({ success: true, data: { destinations: [], hotels: [] } });

  const regex = new RegExp(q, 'i');
  const [destinations, hotels] = await Promise.all([
    Hotel.distinct('location.city', { 'location.city': regex, status: 'approved' }),
    Hotel.find({ name: regex, status: 'approved' }).limit(5).select('name location.city'),
  ]);

  res.json({ success: true, data: { destinations, hotels } });
});

const getHotelById = asyncHandler(async (req, res) => {
  const hotel = await Hotel.findById(req.params.id);
  if (!hotel || hotel.status !== 'approved') throw new ApiError(404, 'Hotel not found');
  const roomTypes = await RoomType.find({ hotel: hotel._id, isActive: true });
  res.json({ success: true, data: { hotel, roomTypes } });
});

module.exports = { searchHotels, getFeaturedHotels, getPopularDestinations, autocomplete, getHotelById };

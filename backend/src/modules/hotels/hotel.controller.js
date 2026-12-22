const Hotel = require('../../models/Hotel');
const RoomType = require('../../models/RoomType');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const escapeRegex = require('../../utils/escapeRegex');

function parseNumber(value, label, { min = -Infinity, max = Infinity, integer = false } = {}) {
  const n = Number(value);
  if (value === '' || !Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    throw new ApiError(400, `${label} is invalid`);
  }
  return n;
}

/**
 * GET /api/hotels?city=Hyderabad&minPrice=2000&maxPrice=5000&minRating=4
 *                  &amenities=Pool,WiFi&sort=price_asc&page=1&limit=10
 *
 * Search + filter + sort (spec sections 9, 10, 11). Price filtering is done
 * against RoomType.basePricePerNight of the hotel's cheapest room, computed
 * via a lookup aggregation so filters on price/amenities/rating all combine.
 */
// $lookup stages that attach the cheapest active room price as `fromPrice`
const fromPriceStages = [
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

const searchHotels = asyncHandler(async (req, res) => {
  const { city, name, q, minPrice, maxPrice, minRating, amenities, sort } = req.query;
  const page = req.query.page === undefined ? 1 : parseNumber(req.query.page, 'page', { min: 1, integer: true });
  const limit = req.query.limit === undefined ? 10 : parseNumber(req.query.limit, 'limit', { min: 1, max: 50, integer: true });
  if (minPrice) parseNumber(minPrice, 'minPrice', { min: 0 });
  if (maxPrice) parseNumber(maxPrice, 'maxPrice', { min: 0 });
  if (minRating) parseNumber(minRating, 'minRating', { min: 0, max: 5 });

  const match = { status: 'approved' };
  if (typeof city === 'string' && city) match['location.city'] = new RegExp(escapeRegex(city), 'i');
  if (typeof name === 'string' && name) match.name = new RegExp(escapeRegex(name), 'i');
  if (typeof q === 'string' && q.trim()) {
    // free-text search box: matches a hotel name or a city
    const re = new RegExp(escapeRegex(q.trim()), 'i');
    match.$or = [{ name: re }, { 'location.city': re }];
  }
  if (minRating) match.avgRating = { $gte: Number(minRating) };
  if (amenities) {
    const list = String(amenities).split(',').map((a) => a.trim());
    match.amenities = { $all: list };
  }

  const pipeline = [
    { $match: match },
    ...fromPriceStages,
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

  pipeline.push({ $skip: (page - 1) * limit }, { $limit: limit });
  pipeline.push({ $project: { cheapestRoom: 0 } });

  const hotels = await Hotel.aggregate(pipeline);
  res.json({ success: true, data: hotels, page, limit });
});

/** GET /api/hotels/featured - admin-curated + top-rated destinations for homepage */
const getFeaturedHotels = asyncHandler(async (req, res) => {
  const hotels = await Hotel.aggregate([
    { $match: { status: 'approved', isFeatured: true } },
    { $limit: 8 },
    ...fromPriceStages,
    { $project: { cheapestRoom: 0 } },
  ]);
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

  if (typeof q !== 'string') return res.json({ success: true, data: { destinations: [], hotels: [] } });
  const regex = new RegExp(escapeRegex(q), 'i');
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

const Review = require('../../models/Review');
const Hotel = require('../../models/Hotel');

/** Recomputes a hotel's avgRating / reviewCount from its visible reviews. */
async function recalcHotelRating(hotelId) {
  const stats = await Review.aggregate([
    { $match: { hotel: hotelId, status: 'visible' } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Hotel.findByIdAndUpdate(hotelId, {
    avgRating: stats.length ? Math.round(stats[0].avg * 10) / 10 : 0,
    reviewCount: stats.length ? stats[0].count : 0,
  });
}

module.exports = { recalcHotelRating };

const mongoose = require('mongoose');
const Hotel = require('../models/Hotel');
const ApiError = require('./ApiError');

/** Public endpoints only serve approved hotels. */
async function requireApprovedHotel(hotelId) {
  if (!mongoose.isValidObjectId(hotelId)) throw new ApiError(404, 'Hotel not found');
  const hotel = await Hotel.findById(hotelId);
  if (!hotel || hotel.status !== 'approved') throw new ApiError(404, 'Hotel not found');
  return hotel;
}

module.exports = { requireApprovedHotel };

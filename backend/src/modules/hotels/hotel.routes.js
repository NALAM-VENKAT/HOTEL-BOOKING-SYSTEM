const express = require('express');
const {
  searchHotels,
  getFeaturedHotels,
  getPopularDestinations,
  autocomplete,
  getHotelById,
} = require('./hotel.controller');

const router = express.Router();

router.get('/', searchHotels);
router.get('/featured', getFeaturedHotels);
router.get('/destinations', getPopularDestinations);
router.get('/autocomplete', autocomplete);
router.get('/:id', getHotelById);

module.exports = router;

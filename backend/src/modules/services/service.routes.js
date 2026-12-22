const express = require('express');
const { getHotelServices } = require('./service.controller');

// mounted at /api/hotels/:hotelId/services
const router = express.Router({ mergeParams: true });

router.get('/', getHotelServices);

module.exports = router;

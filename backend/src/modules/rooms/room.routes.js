const express = require('express');
const { getAvailableRooms } = require('./room.controller');

// mounted at /api/hotels/:hotelId/rooms
const router = express.Router({ mergeParams: true });

router.get('/availability', getAvailableRooms);

module.exports = router;

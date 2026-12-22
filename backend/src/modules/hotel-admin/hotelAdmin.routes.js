const express = require('express');
const { protect } = require('../../middlewares/auth');
const { restrictTo } = require('../../middlewares/role');
const {
  registerHotel,
  updateHotel,
  addRoomType,
  updateRoomType,
  addService,
  getHotelBookings,
  getHotelAnalytics,
} = require('./hotelAdmin.controller');

const router = express.Router();

router.use(protect, restrictTo('hotel_admin', 'platform_admin'));

router.post('/hotels', registerHotel);
router.patch('/hotels/:hotelId', updateHotel);
router.post('/hotels/:hotelId/room-types', addRoomType);
router.patch('/room-types/:roomTypeId', updateRoomType);
router.post('/hotels/:hotelId/services', addService);
router.get('/hotels/:hotelId/bookings', getHotelBookings);
router.get('/hotels/:hotelId/analytics', getHotelAnalytics);

module.exports = router;

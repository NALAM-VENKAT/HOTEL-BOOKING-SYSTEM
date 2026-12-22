const express = require('express');
const { protect } = require('../../middlewares/auth');
const { restrictTo } = require('../../middlewares/role');
const {
  getMyHotel,
  listRoomTypes,
  listServices,
  updateService,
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

router.get('/my-hotel', getMyHotel);
router.post('/hotels', registerHotel);
router.get('/hotels/:hotelId/room-types', listRoomTypes);
router.get('/hotels/:hotelId/services', listServices);
router.patch('/services/:serviceId', updateService);
router.patch('/hotels/:hotelId', updateHotel);
router.post('/hotels/:hotelId/room-types', addRoomType);
router.patch('/room-types/:roomTypeId', updateRoomType);
router.post('/hotels/:hotelId/services', addService);
router.get('/hotels/:hotelId/bookings', getHotelBookings);
router.get('/hotels/:hotelId/analytics', getHotelAnalytics);

module.exports = router;

const express = require('express');
const { protect } = require('../../middlewares/auth');
const { restrictTo } = require('../../middlewares/role');
const {
  listHotels,
  setHotelStatus,
  setHotelFeatured,
  listUsers,
  setUserActive,
  moderateReview,
  getPlatformReport,
} = require('./platformAdmin.controller');

const router = express.Router();

router.use(protect, restrictTo('platform_admin'));

router.get('/hotels', listHotels);
router.patch('/hotels/:hotelId/status', setHotelStatus);
router.patch('/hotels/:hotelId/featured', setHotelFeatured);
router.get('/users', listUsers);
router.patch('/users/:userId/active', setUserActive);
router.patch('/reviews/:reviewId/moderate', moderateReview);
router.get('/report', getPlatformReport);

module.exports = router;

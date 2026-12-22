const express = require('express');
const { protect } = require('../../middlewares/auth');
const {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
} = require('./booking.controller');

const router = express.Router();

router.use(protect); // every booking route requires auth

router.post('/', createBooking);
router.get('/my', getMyBookings);
router.get('/:id', getBookingById);
router.patch('/:id/cancel', cancelBooking);

module.exports = router;

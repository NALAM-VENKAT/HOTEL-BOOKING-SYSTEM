const express = require('express');
const { protect } = require('../../middlewares/auth');
const { confirmPayment } = require('./payment.controller');

const router = express.Router();

router.post('/:bookingId/confirm', protect, confirmPayment);

module.exports = router;

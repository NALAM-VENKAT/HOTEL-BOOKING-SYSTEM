const express = require('express');
const { protect } = require('../../middlewares/auth');
const { getHotelReviews, createReview } = require('./review.controller');

// mounted at /api/hotels/:hotelId/reviews
const router = express.Router({ mergeParams: true });

router.get('/', getHotelReviews);
router.post('/', protect, createReview);

module.exports = router;

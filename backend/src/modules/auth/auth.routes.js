const express = require('express');
const { register, login, me } = require('./auth.controller');
const { protect } = require('../../middlewares/auth');

const { rateLimit } = require('../../middlewares/rateLimit');

const router = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: Number(process.env.LOGIN_RATE_MAX || 10) });

router.post('/register', register);
router.post('/login', loginLimiter, login);
router.get('/me', protect, me);

module.exports = router;

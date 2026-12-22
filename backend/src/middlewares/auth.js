const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');
const ApiError = require('../utils/ApiError');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

// Verifies JWT and attaches req.user
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new ApiError(401, 'Not authenticated - missing token');
  }
  const token = header.split(' ')[1];
  let decoded;
  try {
    decoded = jwt.verify(token, jwtSecret);
  } catch (err) {
    throw new ApiError(401, 'Not authenticated - invalid or expired token');
  }
  const user = await User.findById(decoded.id).select('-password');
  if (!user) throw new ApiError(401, 'Not authenticated - user no longer exists');
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated');
  req.user = user;
  next();
});

module.exports = { protect };

require('dotenv').config();

const jwtSecret = process.env.JWT_SECRET || 'dev_secret';
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || jwtSecret === 'dev_secret' || jwtSecret.startsWith('change_this'))) {
  throw new Error('JWT_SECRET must be set to a strong, unique value in production');
}

module.exports = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/hotel_booking',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  inventoryHoldMinutes: Number(process.env.INVENTORY_HOLD_MINUTES || 10),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};

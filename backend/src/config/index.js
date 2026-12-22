require('dotenv').config();

module.exports = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/hotel_booking',
  jwtSecret: process.env.JWT_SECRET || 'dev_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  inventoryHoldMinutes: Number(process.env.INVENTORY_HOLD_MINUTES || 10),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};

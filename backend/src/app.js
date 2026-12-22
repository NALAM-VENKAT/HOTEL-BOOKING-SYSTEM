const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { clientOrigin } = require('./config');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const authRoutes = require('./modules/auth/auth.routes');
const hotelRoutes = require('./modules/hotels/hotel.routes');
const roomRoutes = require('./modules/rooms/room.routes');
const serviceRoutes = require('./modules/services/service.routes');
const reviewRoutes = require('./modules/reviews/review.routes');
const bookingRoutes = require('./modules/bookings/booking.routes');
const paymentRoutes = require('./modules/payments/payment.routes');
const hotelAdminRoutes = require('./modules/hotel-admin/hotelAdmin.routes');
const platformAdminRoutes = require('./modules/platform-admin/platformAdmin.routes');

const app = express();
app.set('trust proxy', 1); // behind the nginx container; makes req.ip the real client

app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/health', (req, res) => res.json({ success: true, message: 'API is healthy' }));

app.use('/api/auth', authRoutes);
app.use('/api/hotels', hotelRoutes);
// nested resources under a hotel
app.use('/api/hotels/:hotelId/rooms', roomRoutes);
app.use('/api/hotels/:hotelId/services', serviceRoutes);
app.use('/api/hotels/:hotelId/reviews', reviewRoutes);

app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/hotel-admin', hotelAdminRoutes);
app.use('/api/platform-admin', platformAdminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;

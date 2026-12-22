import client from './client';

export const createBooking = (payload) => client.post('/bookings', payload).then((r) => r.data);
export const getMyBookings = () => client.get('/bookings/my').then((r) => r.data);
export const getBookingById = (id) => client.get(`/bookings/${id}`).then((r) => r.data);
export const cancelBooking = (id, reason) =>
  client.patch(`/bookings/${id}/cancel`, { reason }).then((r) => r.data);
export const confirmPayment = (bookingId) =>
  client.post(`/payments/${bookingId}/confirm`).then((r) => r.data);

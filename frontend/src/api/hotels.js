import client from './client';

export const searchHotels = (params) => client.get('/hotels', { params }).then((r) => r.data);
export const getFeaturedHotels = () => client.get('/hotels/featured').then((r) => r.data);
export const getPopularDestinations = () => client.get('/hotels/destinations').then((r) => r.data);
export const autocomplete = (q) => client.get('/hotels/autocomplete', { params: { q } }).then((r) => r.data);
export const getHotelById = (id) => client.get(`/hotels/${id}`).then((r) => r.data);
export const getAvailableRooms = (hotelId, checkIn, checkOut) =>
  client.get(`/hotels/${hotelId}/rooms/availability`, { params: { checkIn, checkOut } }).then((r) => r.data);
export const getHotelServices = (hotelId) => client.get(`/hotels/${hotelId}/services`).then((r) => r.data);
export const getHotelReviews = (hotelId) => client.get(`/hotels/${hotelId}/reviews`).then((r) => r.data);
export const submitReview = (hotelId, payload) =>
  client.post(`/hotels/${hotelId}/reviews`, payload).then((r) => r.data);

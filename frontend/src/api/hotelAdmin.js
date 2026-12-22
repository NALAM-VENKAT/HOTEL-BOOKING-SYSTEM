import client from './client';

export const registerHotel = (payload) => client.post('/hotel-admin/hotels', payload).then((r) => r.data);
export const updateHotel = (hotelId, payload) => client.patch(`/hotel-admin/hotels/${hotelId}`, payload).then((r) => r.data);
export const addRoomType = (hotelId, payload) => client.post(`/hotel-admin/hotels/${hotelId}/room-types`, payload).then((r) => r.data);
export const updateRoomType = (roomTypeId, payload) => client.patch(`/hotel-admin/room-types/${roomTypeId}`, payload).then((r) => r.data);
export const addService = (hotelId, payload) => client.post(`/hotel-admin/hotels/${hotelId}/services`, payload).then((r) => r.data);
export const getHotelBookings = (hotelId) => client.get(`/hotel-admin/hotels/${hotelId}/bookings`).then((r) => r.data);
export const getHotelAnalytics = (hotelId) => client.get(`/hotel-admin/hotels/${hotelId}/analytics`).then((r) => r.data);
export const getMyHotel = () => client.get('/hotel-admin/my-hotel').then((r) => r.data);
export const listRoomTypes = (hotelId) => client.get(`/hotel-admin/hotels/${hotelId}/room-types`).then((r) => r.data);
export const listServices = (hotelId) => client.get(`/hotel-admin/hotels/${hotelId}/services`).then((r) => r.data);
export const updateService = (serviceId, payload) => client.patch(`/hotel-admin/services/${serviceId}`, payload).then((r) => r.data);

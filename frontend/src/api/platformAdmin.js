import client from './client';

export const listHotels = (status) => client.get('/platform-admin/hotels', { params: status ? { status } : {} }).then((r) => r.data);
export const setHotelStatus = (hotelId, status) => client.patch(`/platform-admin/hotels/${hotelId}/status`, { status }).then((r) => r.data);
export const setHotelFeatured = (hotelId, isFeatured) => client.patch(`/platform-admin/hotels/${hotelId}/featured`, { isFeatured }).then((r) => r.data);
export const listUsers = (role) => client.get('/platform-admin/users', { params: role ? { role } : {} }).then((r) => r.data);
export const setUserActive = (userId, isActive) => client.patch(`/platform-admin/users/${userId}/active`, { isActive }).then((r) => r.data);
export const getPlatformReport = () => client.get('/platform-admin/report').then((r) => r.data);

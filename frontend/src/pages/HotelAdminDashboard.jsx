import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  registerHotel, addRoomType, addService, getHotelBookings, getHotelAnalytics,
} from '../api/hotelAdmin';

const TABS = ['Overview', 'Rooms', 'Services', 'Bookings'];

export default function HotelAdminDashboard() {
  const { user } = useAuth();
  const [hotel, setHotel] = useState(user?.managedHotel ? { _id: user.managedHotel } : null);
  const [tab, setTab] = useState('Overview');
  const [analytics, setAnalytics] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [roomForm, setRoomForm] = useState({ name: '', bedType: 'Double', basePricePerNight: '', totalUnits: '' });
  const [serviceForm, setServiceForm] = useState({ name: '', price: '', pricingUnit: 'PER_BOOKING' });
  const [hotelForm, setHotelForm] = useState({ name: '', city: '', address: '', description: '' });
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!hotel?._id) return;
    getHotelAnalytics(hotel._id).then((res) => setAnalytics(res.data)).catch(() => {});
    getHotelBookings(hotel._id).then((res) => setBookings(res.data)).catch(() => {});
  }, [hotel]);

  const submitHotel = async (e) => {
    e.preventDefault();
    const res = await registerHotel({
      name: hotelForm.name,
      description: hotelForm.description,
      location: { city: hotelForm.city, address: hotelForm.address },
    });
    setHotel(res.data);
    setMessage('Property submitted — it will appear once approved by a platform admin.');
  };

  const submitRoom = async (e) => {
    e.preventDefault();
    await addRoomType(hotel._id, {
      ...roomForm,
      basePricePerNight: Number(roomForm.basePricePerNight),
      totalUnits: Number(roomForm.totalUnits),
    });
    setRoomForm({ name: '', bedType: 'Double', basePricePerNight: '', totalUnits: '' });
    setMessage('Room type added.');
  };

  const submitService = async (e) => {
    e.preventDefault();
    await addService(hotel._id, { ...serviceForm, price: Number(serviceForm.price) });
    setServiceForm({ name: '', price: '', pricingUnit: 'PER_BOOKING' });
    setMessage('Service added.');
  };

  if (!hotel?._id) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <h1 className="font-display text-3xl font-semibold text-ink">Register your property</h1>
        <p className="mt-2 text-sm text-ink/50">Your hotel goes live once a platform admin approves it.</p>
        <form onSubmit={submitHotel} className="mt-6 space-y-4">
          <input required placeholder="Hotel name" value={hotelForm.name}
            onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <input required placeholder="City" value={hotelForm.city}
            onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <input placeholder="Address" value={hotelForm.address}
            onChange={(e) => setHotelForm({ ...hotelForm, address: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <textarea placeholder="Description" value={hotelForm.description}
            onChange={(e) => setHotelForm({ ...hotelForm, description: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" rows={3} />
          <button type="submit" className="w-full rounded-lg bg-jade-500 py-2.5 text-sm font-semibold text-white hover:bg-jade-600">
            Submit for approval
          </button>
        </form>
        {message && <p className="mt-4 text-sm text-jade-700">{message}</p>}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-display text-3xl font-semibold text-ink">Property dashboard</h1>

      <div className="mt-6 flex gap-2 border-b border-jade-100">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium ${tab === t ? 'border-b-2 border-jade-500 text-jade-700' : 'text-ink/50'}`}>
            {t}
          </button>
        ))}
      </div>

      {message && <p className="mt-4 text-sm text-jade-700">{message}</p>}

      {tab === 'Overview' && analytics && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ['Revenue', `₹${analytics.totalRevenue}`],
            ['Bookings', analytics.totalBookings],
            ['Avg rating', analytics.avgRating || '—'],
            ['Reviews', analytics.reviewCount],
          ].map(([label, val]) => (
            <div key={label} className="rounded-2xl border border-jade-100 bg-white p-4">
              <p className="text-xs text-ink/40">{label}</p>
              <p className="mt-1 font-display text-xl font-semibold text-jade-700">{val}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'Rooms' && (
        <form onSubmit={submitRoom} className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-jade-100 bg-white p-5">
          <input required placeholder="Room type name" value={roomForm.name}
            onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
            className="col-span-2 rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <select value={roomForm.bedType} onChange={(e) => setRoomForm({ ...roomForm, bedType: e.target.value })}
            className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none">
            {['Single', 'Double', 'Queen', 'King', 'Twin'].map((b) => <option key={b}>{b}</option>)}
          </select>
          <input required type="number" placeholder="Price / night" value={roomForm.basePricePerNight}
            onChange={(e) => setRoomForm({ ...roomForm, basePricePerNight: e.target.value })}
            className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <input required type="number" placeholder="Total units" value={roomForm.totalUnits}
            onChange={(e) => setRoomForm({ ...roomForm, totalUnits: e.target.value })}
            className="col-span-2 rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <button type="submit" className="col-span-2 rounded-lg bg-jade-500 py-2 text-sm font-semibold text-white hover:bg-jade-600">
            Add room type
          </button>
        </form>
      )}

      {tab === 'Services' && (
        <form onSubmit={submitService} className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-jade-100 bg-white p-5">
          <input required placeholder="Service name" value={serviceForm.name}
            onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
            className="col-span-2 rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <input required type="number" placeholder="Price" value={serviceForm.price}
            onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })}
            className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <select value={serviceForm.pricingUnit} onChange={(e) => setServiceForm({ ...serviceForm, pricingUnit: e.target.value })}
            className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none">
            {['PER_BOOKING', 'PER_ROOM', 'PER_GUEST', 'PER_NIGHT', 'PER_ROOM_PER_NIGHT'].map((u) => <option key={u}>{u}</option>)}
          </select>
          <button type="submit" className="col-span-2 rounded-lg bg-jade-500 py-2 text-sm font-semibold text-white hover:bg-jade-600">
            Add service
          </button>
        </form>
      )}

      {tab === 'Bookings' && (
        <div className="mt-6 space-y-3">
          {bookings.length === 0 ? (
            <p className="text-ink/40">No bookings yet.</p>
          ) : (
            bookings.map((b) => (
              <div key={b._id} className="flex items-center justify-between rounded-xl border border-jade-100 bg-white p-4">
                <div>
                  <p className="font-medium text-ink">{b.customer?.name}</p>
                  <p className="text-xs text-ink/40">{b.checkIn?.slice(0, 10)} → {b.checkOut?.slice(0, 10)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-jade-700">{b.status}</p>
                  <p className="text-sm text-ink/60">₹{b.pricing?.grandTotal}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

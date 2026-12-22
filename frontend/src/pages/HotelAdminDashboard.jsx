import React, { useEffect, useState } from 'react';
import {
  registerHotel, addRoomType, addService, getHotelBookings, getHotelAnalytics,
  getMyHotel, listRoomTypes, listServices, updateRoomType, updateService,
} from '../api/hotelAdmin';
import { formatDay } from '../utils/dates';

const TABS = ['Overview', 'Rooms', 'Services', 'Bookings'];
const UNITS = ['PER_BOOKING', 'PER_ROOM', 'PER_GUEST', 'PER_NIGHT', 'PER_ROOM_PER_NIGHT'];
const input = 'rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none';

export default function HotelAdminDashboard() {
  // the property is looked up on the server, so leaving and returning never
  // shows the registration form again for an owner who already has one
  const [hotel, setHotel] = useState(null);
  const [hotelLoading, setHotelLoading] = useState(true);
  const [tab, setTab] = useState('Overview');
  const [analytics, setAnalytics] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [services, setServices] = useState([]);
  const [roomForm, setRoomForm] = useState({ name: '', bedType: 'Double', basePricePerNight: '', totalUnits: '' });
  const [serviceForm, setServiceForm] = useState({ name: '', price: '', pricingUnit: 'PER_BOOKING' });
  const [hotelForm, setHotelForm] = useState({ name: '', city: '', address: '', description: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // runs an action, reporting success/failure instead of failing silently
  const run = async (action, success) => {
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      await action();
      if (success) setMessage(success);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const loadRooms = (id) => listRoomTypes(id).then((res) => setRooms(res.data));
  const loadServices = (id) => listServices(id).then((res) => setServices(res.data));

  useEffect(() => {
    getMyHotel()
      .then((res) => setHotel(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load your property.'))
      .finally(() => setHotelLoading(false));
  }, []);

  useEffect(() => {
    if (!hotel?._id) return;
    getHotelAnalytics(hotel._id).then((res) => setAnalytics(res.data)).catch(() => setError('Could not load analytics.'));
    getHotelBookings(hotel._id).then((res) => setBookings(res.data)).catch(() => setError('Could not load bookings.'));
    loadRooms(hotel._id).catch(() => setError('Could not load room types.'));
    loadServices(hotel._id).catch(() => setError('Could not load services.'));
  }, [hotel?._id]);

  const submitHotel = (e) => {
    e.preventDefault();
    run(async () => {
      const res = await registerHotel({
        name: hotelForm.name,
        description: hotelForm.description,
        location: { city: hotelForm.city, address: hotelForm.address },
      });
      setHotel(res.data);
    }, 'Property submitted — it will appear once approved by a platform admin.');
  };

  const submitRoom = (e) => {
    e.preventDefault();
    run(async () => {
      await addRoomType(hotel._id, {
        ...roomForm,
        basePricePerNight: Number(roomForm.basePricePerNight),
        totalUnits: Number(roomForm.totalUnits),
      });
      setRoomForm({ name: '', bedType: 'Double', basePricePerNight: '', totalUnits: '' });
      await loadRooms(hotel._id);
    }, 'Room type added.');
  };

  const submitService = (e) => {
    e.preventDefault();
    run(async () => {
      await addService(hotel._id, { ...serviceForm, price: Number(serviceForm.price) });
      setServiceForm({ name: '', price: '', pricingUnit: 'PER_BOOKING' });
      await loadServices(hotel._id);
    }, 'Service added.');
  };

  const saveRoom = (room, changes) =>
    run(async () => {
      await updateRoomType(room._id, changes);
      await loadRooms(hotel._id);
    }, `${room.name} updated.`);

  const saveService = (svc, changes) =>
    run(async () => {
      await updateService(svc._id, changes);
      await loadServices(hotel._id);
    }, `${svc.name} updated.`);

  if (hotelLoading) return <div className="py-24 text-center text-ink/40">Loading...</div>;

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
          <button type="submit" disabled={submitting} className="w-full rounded-lg bg-jade-500 py-2.5 text-sm font-semibold text-white hover:bg-jade-600">
            Submit for approval
          </button>
        </form>
        {message && <p className="mt-4 text-sm text-jade-700">{message}</p>}
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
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
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {tab === 'Overview' && (
        <p className="mt-4 text-sm text-ink/60">{hotel.name} · status: <span className="font-semibold">{hotel.status}</span></p>
      )}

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
        <div className="mt-6 space-y-3">
          {rooms.map((r) => (
            <EditRow key={r._id} item={r} disabled={submitting}
              fields={[
                { key: 'basePricePerNight', label: 'Price / night' },
                { key: 'totalUnits', label: 'Units' },
              ]}
              title={`${r.name} · ${r.bedType}`}
              onSave={(changes) => saveRoom(r, changes)} />
          ))}
          {rooms.length === 0 && <p className="text-ink/40">No room types yet.</p>}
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
          <input required type="number" min="0" placeholder="Price / night" value={roomForm.basePricePerNight}
            onChange={(e) => setRoomForm({ ...roomForm, basePricePerNight: e.target.value })}
            className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <input required type="number" min="0" placeholder="Total units" value={roomForm.totalUnits}
            onChange={(e) => setRoomForm({ ...roomForm, totalUnits: e.target.value })}
            className="col-span-2 rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <button type="submit" disabled={submitting} className="col-span-2 rounded-lg bg-jade-500 py-2 text-sm font-semibold text-white hover:bg-jade-600">
            Add room type
          </button>
        </form>
      )}

      {tab === 'Services' && (
        <div className="mt-6 space-y-3">
          {services.map((sv) => (
            <EditRow key={sv._id} item={sv} disabled={submitting}
              fields={[{ key: 'price', label: 'Price' }]}
              title={`${sv.name} · ${sv.pricingUnit.replace(/_/g, ' ').toLowerCase()}`}
              onSave={(changes) => saveService(sv, changes)} />
          ))}
          {services.length === 0 && <p className="text-ink/40">No services yet.</p>}
        </div>
      )}

      {tab === 'Services' && (
        <form onSubmit={submitService} className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-jade-100 bg-white p-5">
          <input required placeholder="Service name" value={serviceForm.name}
            onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
            className="col-span-2 rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <input required type="number" min="0" placeholder="Price" value={serviceForm.price}
            onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })}
            className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <select value={serviceForm.pricingUnit} onChange={(e) => setServiceForm({ ...serviceForm, pricingUnit: e.target.value })}
            className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none">
            {UNITS.map((u) => <option key={u}>{u}</option>)}
          </select>
          <button type="submit" disabled={submitting} className="col-span-2 rounded-lg bg-jade-500 py-2 text-sm font-semibold text-white hover:bg-jade-600">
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
                  <p className="text-xs text-ink/40">{formatDay(b.checkIn)} → {formatDay(b.checkOut)}</p>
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

// One row of the rooms/services list: numeric fields editable in place, plus an active toggle.
function EditRow({ item, title, fields, onSave, disabled }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, item[f.key]])));
  const dirty = fields.some((f) => Number(values[f.key]) !== item[f.key]);
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-jade-100 bg-white p-4 ${item.isActive ? '' : 'opacity-60'}`}>
      <p className="font-medium text-ink">{title}{!item.isActive && <span className="ml-2 text-xs text-ink/40">(inactive)</span>}</p>
      <div className="flex flex-wrap items-center gap-2">
        {fields.map((f) => (
          <label key={f.key} className="text-xs text-ink/50">
            {f.label}
            <input type="number" min="0" value={values[f.key]}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              className={`ml-1 w-24 ${input}`} />
          </label>
        ))}
        <button disabled={!dirty || disabled}
          onClick={() => onSave(Object.fromEntries(fields.map((f) => [f.key, Number(values[f.key])])))}
          className="rounded-full bg-jade-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-jade-600 disabled:opacity-40">
          Save
        </button>
        <button disabled={disabled} onClick={() => onSave({ isActive: !item.isActive })}
          className="rounded-full border border-jade-200 px-3 py-1.5 text-xs font-medium text-ink/60 hover:bg-jade-50">
          {item.isActive ? 'Deactivate' : 'Activate'}
        </button>
      </div>
    </div>
  );
}

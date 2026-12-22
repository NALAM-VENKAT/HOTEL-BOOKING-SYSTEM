import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { getHotelById, getAvailableRooms, getHotelServices, getHotelReviews } from '../api/hotels';
import { useAuth } from '../context/AuthContext';
import RoomCard from '../components/RoomCard';

import { todayPlus, addDays, nightsBetween } from '../utils/dates';

export default function HotelDetails() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [services, setServices] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [selection, setSelection] = useState({}); // roomTypeId -> quantity
  const [selectedServices, setSelectedServices] = useState({}); // serviceId -> quantity
  const [loading, setLoading] = useState(true);

  const checkIn = params.get('checkIn') || todayPlus(7);
  let checkOut = params.get('checkOut') || todayPlus(10);
  // never show or send a stay that ends on/before it starts
  if (nightsBetween(checkIn, checkOut) < 1) checkOut = addDays(checkIn, 1);
  const guests = params.get('guests') || 1;

  useEffect(() => {
    getHotelById(id).then((res) => setHotel(res.data.hotel)).catch(() => {});
    getHotelServices(id).then((res) => setServices(res.data)).catch(() => {});
    getHotelReviews(id).then((res) => setReviews(res.data)).catch(() => {});
  }, [id]);

  useEffect(() => {
    setLoading(true);
    getAvailableRooms(id, checkIn, checkOut)
      .then((res) => setRooms(res.data))
      .catch(() => setRooms([]))
      .finally(() => setLoading(false));
  }, [id, checkIn, checkOut]);

  const setDates = (key, value) => {
    if (!value) return;
    const p = new URLSearchParams(params);
    p.set('checkIn', checkIn);
    p.set('checkOut', checkOut);
    p.set(key, value);
    if (key === 'checkIn' && nightsBetween(value, p.get('checkOut')) < 1) p.set('checkOut', addDays(value, 1));
    setParams(p);
    // availability is per date range, so earlier room picks no longer apply
    setSelection({});
  };

  const roomsSelected = Object.entries(selection).filter(([, q]) => q > 0);
  const roomsSubtotal = roomsSelected.reduce((sum, [rtId, qty]) => {
    const room = rooms.find((r) => r._id === rtId);
    if (!room) return sum;
    const nights = nightsBetween(checkIn, checkOut);
    return sum + room.basePricePerNight * qty * nights;
  }, 0);

  const goToReview = () => {
    if (!user) return navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
    if (roomsSelected.length === 0) return;

    const payload = {
      hotelId: id,
      checkIn,
      checkOut,
      guests: Number(guests),
      rooms: roomsSelected.map(([roomTypeId, quantity], index) => ({
        roomTypeId,
        quantity,
        // Whole-booking charges (per booking / guest / night) go on the first
        // room line only; per-room charges apply to every line.
        services: Object.entries(selectedServices)
          .filter(([, qty]) => qty > 0)
          .filter(([serviceId]) => {
            const svc = services.find((x) => x._id === serviceId);
            const perRoom = svc && ['PER_ROOM', 'PER_ROOM_PER_NIGHT'].includes(svc.pricingUnit);
            return perRoom || index === 0;
          })
          .map(([serviceId, quantity]) => ({ serviceId, quantity })),
      })),
    };
    navigate('/booking-review', { state: { payload, hotel } });
  };

  if (!hotel) return <div className="py-24 text-center text-ink/40">Loading...</div>;

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-2 flex h-56 items-center justify-center rounded-2xl bg-gradient-to-br from-jade-100 to-jade-50 text-jade-400 sm:h-72">
        <span className="font-display text-6xl">{hotel.name.charAt(0)}</span>
      </div>

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">{hotel.name}</h1>
          <p className="mt-1 text-ink/50">{hotel.location?.address || hotel.location?.city}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            {hotel.avgRating > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-marigold-500/10 px-2.5 py-1 font-semibold text-marigold-600">
                ★ {hotel.avgRating} · {hotel.reviewCount} reviews
              </span>
            )}
            <span className="text-ink/50">{'★'.repeat(hotel.starRating)} hotel</span>
          </div>
        </div>
      </div>

      <p className="mt-4 max-w-2xl text-ink/70">{hotel.description}</p>

      {hotel.amenities?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {hotel.amenities.map((a) => (
            <span key={a} className="rounded-full border border-jade-100 px-3 py-1 text-xs text-ink/60">{a}</span>
          ))}
        </div>
      )}

      <div className="mt-6 rounded-2xl border border-jade-100 bg-white p-4">
        <p className="mb-1 text-xs font-semibold text-ink/50">Check-in {hotel.policies?.checkInTime} · Check-out {hotel.policies?.checkOutTime}</p>
        <div className="flex flex-wrap gap-3">
          <input type="date" value={checkIn} min={todayPlus(0)} onChange={(e) => setDates('checkIn', e.target.value)}
            className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
          <input type="date" value={checkOut} min={addDays(checkIn, 1)} onChange={(e) => setDates('checkOut', e.target.value)}
            className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
        </div>
      </div>

      {/* Rooms */}
      <section className="mt-10">
        <h2 className="font-display text-2xl font-semibold text-ink">Available rooms</h2>
        <div className="mt-4 space-y-4">
          {loading ? (
            <p className="text-ink/40">Checking availability...</p>
          ) : rooms.length === 0 ? (
            <p className="text-ink/40">No room types configured for this hotel yet.</p>
          ) : (
            rooms.map((room) => (
              <RoomCard
                key={room._id}
                room={room}
                quantity={selection[room._id] || 0}
                onQuantityChange={(rtId, qty) => setSelection({ ...selection, [rtId]: qty })}
              />
            ))
          )}
        </div>
      </section>

      {/* Services */}
      {services.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-semibold text-ink">Add extras</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {services.map((svc) => (
              <label key={svc._id} className="flex cursor-pointer items-center justify-between rounded-xl border border-jade-100 bg-white p-4">
                <div>
                  <p className="font-medium text-ink">{svc.name}</p>
                  <p className="text-xs text-ink/40">₹{svc.price} · {svc.pricingUnit.replace(/_/g, ' ').toLowerCase()}</p>
                </div>
                <input
                  type="checkbox"
                  checked={!!selectedServices[svc._id]}
                  onChange={(e) => setSelectedServices({ ...selectedServices, [svc._id]: e.target.checked ? 1 : 0 })}
                  className="h-5 w-5 accent-jade-500"
                />
              </label>
            ))}
          </div>
        </section>
      )}

      {/* Reviews */}
      <section className="mt-10">
        <h2 className="font-display text-2xl font-semibold text-ink">Guest reviews</h2>
        {reviews.length === 0 ? (
          <p className="mt-3 text-ink/40">No reviews yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {reviews.slice(0, 5).map((r) => (
              <div key={r._id} className="rounded-xl border border-jade-100 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-ink">{r.customer?.name || 'Guest'}</p>
                  <span className="text-sm font-semibold text-marigold-600">★ {r.rating}</span>
                </div>
                {r.comment && <p className="mt-1 text-sm text-ink/60">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sticky booking bar */}
      {roomsSelected.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-jade-100 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm text-ink/50">{roomsSelected.length} room type(s) selected</p>
              <p className="font-display text-xl font-semibold text-jade-700">₹{roomsSubtotal} <span className="text-xs font-sans font-normal text-ink/40">before taxes</span></p>
            </div>
            <button onClick={goToReview}
              className="rounded-full bg-jade-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-jade-600">
              Review booking →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

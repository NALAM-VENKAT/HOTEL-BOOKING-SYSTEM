import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { confirmPayment, getBookingById } from '../api/bookings';
import { formatDay } from '../utils/dates';

export default function Payment() {
  const { bookingId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  // the booking arrives in router state right after booking; on a refresh or a
  // "Pay now" from the dashboard it is loaded from the server instead
  const [booking, setBooking] = useState(state?.booking || null);
  const [hotel, setHotel] = useState(state?.hotel || null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!bookingId) return;
    getBookingById(bookingId)
      .then((res) => {
        setBooking(res.data.booking);
        setHotel(res.data.booking.hotel);
      })
      .catch((err) => setLoadError(err.response?.data?.message || 'Could not load this booking.'));
  }, [bookingId]);

  if (loadError) {
    return <div className="mx-auto max-w-lg px-6 py-24 text-center text-red-600">{loadError}</div>;
  }
  if (!booking) {
    return bookingId ? (
      <div className="py-24 text-center text-ink/40">Loading...</div>
    ) : (
      <div className="mx-auto max-w-lg px-6 py-24 text-center text-ink/50">
        No booking to pay for. Start a search to book a room.
      </div>
    );
  }

  const { pricing } = booking;
  const expired = booking.status === 'expired' || (booking.expiresAt && new Date(booking.expiresAt) <= new Date());

  const pay = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await confirmPayment(booking._id);
      setBooking(res.data.booking);
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed. Your room hold may have expired — try again.');
    } finally {
      setLoading(false);
    }
  };

  if (done || booking.status === 'confirmed') {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-jade-500 text-3xl text-white">✓</div>
        <h1 className="mt-6 font-display text-3xl font-semibold text-ink">Booking confirmed</h1>
        <p className="mt-2 text-ink/60">{hotel?.name} · {formatDay(booking.checkIn)} → {formatDay(booking.checkOut)}</p>
        <p className="mt-1 text-sm text-ink/40">A confirmation has been added to your bookings.</p>
        <button onClick={() => navigate('/dashboard')}
          className="mt-8 rounded-full bg-jade-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-jade-600">
          View my bookings
        </button>
      </div>
    );
  }

  if (booking.status !== 'pending_payment' || expired) {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center text-ink/60">
        <p>This booking can no longer be paid for ({expired ? 'the room hold expired' : booking.status.replace('_', ' ')}).</p>
        <Link to="/" className="mt-4 inline-block font-medium text-jade-700">Find a stay →</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="font-display text-3xl font-semibold text-ink">Payment</h1>
      <p className="mt-1 text-sm text-ink/50">Simulated gateway — no real charge is made.</p>
      <p className="mt-1 text-sm text-ink/50">{hotel?.name} · {formatDay(booking.checkIn)} → {formatDay(booking.checkOut)}</p>

      <div className="mt-8 space-y-2 rounded-2xl border border-jade-100 bg-white p-6">
        <div className="flex justify-between text-sm text-ink/60"><span>Rooms</span><span>₹{pricing.roomsTotal}</span></div>
        <div className="flex justify-between text-sm text-ink/60"><span>Services</span><span>₹{pricing.servicesTotal}</span></div>
        <div className="flex justify-between text-sm text-ink/60"><span>Taxes</span><span>₹{pricing.taxes}</span></div>
        <div className="mt-2 flex justify-between border-t border-jade-100 pt-3 font-display text-lg font-semibold text-jade-700">
          <span>Total</span><span>₹{pricing.grandTotal}</span>
        </div>
      </div>
      {booking.expiresAt && (
        <p className="mt-3 text-xs text-ink/40">Rooms are held until {new Date(booking.expiresAt).toLocaleTimeString()}.</p>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <button disabled={loading} onClick={pay}
        className="mt-6 w-full rounded-full bg-marigold-500 py-3 text-sm font-semibold text-ink transition hover:bg-marigold-400 disabled:opacity-60">
        {loading ? 'Processing...' : `Pay ₹${pricing.grandTotal}`}
      </button>
    </div>
  );
}

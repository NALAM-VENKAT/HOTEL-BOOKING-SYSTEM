import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { confirmPayment } from '../api/bookings';

export default function Payment() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!state?.booking) {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center text-ink/50">
        No booking to pay for. Start a search to book a room.
      </div>
    );
  }

  const { booking, hotel } = state;
  const { pricing } = booking;

  const pay = async () => {
    setError('');
    setLoading(true);
    try {
      await confirmPayment(booking._id);
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed. Your room hold may have expired — try again.');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-jade-500 text-3xl text-white">✓</div>
        <h1 className="mt-6 font-display text-3xl font-semibold text-ink">Booking confirmed</h1>
        <p className="mt-2 text-ink/60">{hotel?.name} · {booking.checkIn} → {booking.checkOut}</p>
        <p className="mt-1 text-sm text-ink/40">A confirmation has been added to your bookings.</p>
        <button onClick={() => navigate('/dashboard')}
          className="mt-8 rounded-full bg-jade-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-jade-600">
          View my bookings
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="font-display text-3xl font-semibold text-ink">Payment</h1>
      <p className="mt-1 text-sm text-ink/50">Simulated gateway — no real charge is made.</p>

      <div className="mt-8 space-y-2 rounded-2xl border border-jade-100 bg-white p-6">
        <div className="flex justify-between text-sm text-ink/60"><span>Rooms</span><span>₹{pricing.roomsTotal}</span></div>
        <div className="flex justify-between text-sm text-ink/60"><span>Services</span><span>₹{pricing.servicesTotal}</span></div>
        <div className="flex justify-between text-sm text-ink/60"><span>Taxes</span><span>₹{pricing.taxes}</span></div>
        <div className="mt-2 flex justify-between border-t border-jade-100 pt-3 font-display text-lg font-semibold text-jade-700">
          <span>Total</span><span>₹{pricing.grandTotal}</span>
        </div>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <button disabled={loading} onClick={pay}
        className="mt-6 w-full rounded-full bg-marigold-500 py-3 text-sm font-semibold text-ink transition hover:bg-marigold-400 disabled:opacity-60">
        {loading ? 'Processing...' : `Pay ₹${pricing.grandTotal}`}
      </button>
    </div>
  );
}

import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createBooking } from '../api/bookings';
import { nightsBetween, formatDay } from '../utils/dates';

export default function BookingReview() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!state?.payload) {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center text-ink/50">
        Nothing to review yet. Start from a hotel's page and select some rooms.
      </div>
    );
  }

  const { payload, hotel } = state;
  const nights = nightsBetween(payload.checkIn, payload.checkOut);

  const confirmAndHold = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await createBooking(payload);
      navigate(`/payment/${res.data.booking._id}`, { state: { booking: res.data.booking, rooms: res.data.rooms, hotel } });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create booking — one of your rooms may have sold out.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="font-display text-3xl font-semibold text-ink">Review your booking</h1>
      <p className="mt-1 text-sm text-ink/50">
        Nothing is charged yet — rooms are held for a few minutes while you confirm.
      </p>

      {/* boarding-pass style stub card - the signature element */}
      <div className="stub-edge relative mt-8 flex overflow-hidden rounded-2xl border border-jade-100 bg-white shadow-sm">
        <div className="flex-1 p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-jade-600">{hotel?.name}</p>
          <p className="mt-0.5 text-sm text-ink/50">{hotel?.location?.city}</p>

          <div className="mt-5 grid grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-ink/40">Check-in</p>
              <p className="font-medium text-ink">{formatDay(payload.checkIn)}</p>
            </div>
            <div>
              <p className="text-xs text-ink/40">Check-out</p>
              <p className="font-medium text-ink">{formatDay(payload.checkOut)}</p>
            </div>
            <div>
              <p className="text-xs text-ink/40">Guests</p>
              <p className="font-medium text-ink">{payload.guests}</p>
            </div>
          </div>

          <div className="mt-5 space-y-2 border-t border-dashed border-jade-100 pt-4">
            {payload.rooms.map((r, i) => (
              <div key={i} className="flex items-center justify-between text-sm text-ink/70">
                <span>Room {i + 1} · {r.quantity}x · {nights} night{nights > 1 ? 's' : ''}</span>
                {r.services?.length > 0 && <span className="text-xs text-ink/40">+{r.services.length} extra(s)</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="flex w-32 shrink-0 flex-col items-center justify-center gap-1 bg-jade-500 p-4 text-center text-white">
          <p className="text-[10px] uppercase tracking-wide text-jade-100">Status</p>
          <p className="font-display text-sm font-semibold">Pending</p>
        </div>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <button
        disabled={loading}
        onClick={confirmAndHold}
        className="mt-6 w-full rounded-full bg-marigold-500 py-3 text-sm font-semibold text-ink transition hover:bg-marigold-400 disabled:opacity-60"
      >
        {loading ? 'Holding your rooms...' : 'Continue to payment'}
      </button>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyBookings, cancelBooking } from '../api/bookings';

const statusStyles = {
  pending_payment: 'bg-marigold-500/10 text-marigold-600',
  confirmed: 'bg-jade-500/10 text-jade-700',
  cancelled: 'bg-red-500/10 text-red-600',
  expired: 'bg-ink/5 text-ink/40',
  completed: 'bg-jade-900/5 text-jade-900',
};

export default function CustomerDashboard() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getMyBookings().then((res) => setBookings(res.data)).finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleCancel = async (id) => {
    if (!confirm('Cancel this booking?')) return;
    await cancelBooking(id, 'Cancelled from dashboard');
    load();
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-display text-3xl font-semibold text-ink">My bookings</h1>

      {loading ? (
        <p className="mt-8 text-ink/40">Loading...</p>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-jade-200 py-16 text-center text-ink/40">
          No bookings yet. <Link to="/" className="font-medium text-jade-700">Find a stay →</Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {bookings.map((b) => (
            <div key={b._id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-jade-100 bg-white p-5">
              <div>
                <p className="font-display text-lg font-semibold text-ink">{b.hotel?.name}</p>
                <p className="text-sm text-ink/50">{b.hotel?.location?.city}</p>
                <p className="mt-1 text-sm text-ink/60">{b.checkIn?.slice(0, 10)} → {b.checkOut?.slice(0, 10)} · {b.guests} guest(s)</p>
              </div>
              <div className="flex items-center gap-4">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[b.status] || 'bg-ink/5 text-ink/50'}`}>
                  {b.status.replace('_', ' ')}
                </span>
                <p className="font-display text-lg font-semibold text-jade-700">₹{b.pricing?.grandTotal}</p>
                {['pending_payment', 'confirmed'].includes(b.status) && (
                  <button onClick={() => handleCancel(b._id)}
                    className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

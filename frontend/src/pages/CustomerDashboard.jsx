import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyBookings, cancelBooking } from '../api/bookings';
import { submitReview } from '../api/hotels';
import { formatDay } from '../utils/dates';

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
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState(null); // booking id with the review form open
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });

  const load = () => {
    setLoading(true);
    getMyBookings()
      .then((res) => setBookings(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load your bookings.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const errorText = (err, fallback) => err.response?.data?.message || fallback;

  const handleCancel = async (id) => {
    if (!confirm('Cancel this booking?')) return;
    setError('');
    try {
      await cancelBooking(id, 'Cancelled from dashboard');
      load();
    } catch (err) {
      setError(errorText(err, 'Could not cancel this booking.'));
    }
  };

  const sendReview = async (b) => {
    setError('');
    try {
      await submitReview(b.hotel._id, { bookingId: b._id, rating: Number(reviewForm.rating), comment: reviewForm.comment });
      setReviewing(null);
      setReviewForm({ rating: 5, comment: '' });
      load();
    } catch (err) {
      setError(errorText(err, 'Could not submit your review.'));
    }
  };

  const now = Date.now();
  const canReview = (b) =>
    ['confirmed', 'completed'].includes(b.status) && !b.reviewed && new Date(b.checkOut).getTime() <= now;
  const canPay = (b) =>
    b.status === 'pending_payment' && (!b.expiresAt || new Date(b.expiresAt).getTime() > now);

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-display text-3xl font-semibold text-ink">My bookings</h1>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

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
                <p className="mt-1 text-sm text-ink/60">{formatDay(b.checkIn)} → {formatDay(b.checkOut)} · {b.guests} guest(s)</p>
              </div>
              <div className="flex items-center gap-4">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[b.status] || 'bg-ink/5 text-ink/50'}`}>
                  {b.status.replace('_', ' ')}
                </span>
                <p className="font-display text-lg font-semibold text-jade-700">₹{b.pricing?.grandTotal}</p>
                {canPay(b) && (
                  <Link to={`/payment/${b._id}`}
                    className="rounded-full bg-marigold-500 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-marigold-400">
                    Pay now
                  </Link>
                )}
                {canReview(b) && (
                  <button onClick={() => setReviewing(reviewing === b._id ? null : b._id)}
                    className="rounded-full border border-jade-200 px-3 py-1.5 text-xs font-medium text-jade-700 hover:bg-jade-50">
                    Write a review
                  </button>
                )}
                {b.reviewed && <span className="text-xs text-ink/40">Reviewed</span>}
                {['pending_payment', 'confirmed'].includes(b.status) && (
                  <button onClick={() => handleCancel(b._id)}
                    className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">
                    Cancel
                  </button>
                )}
              </div>
              {reviewing === b._id && (
                <div className="w-full space-y-3 border-t border-jade-100 pt-4">
                  <label className="block text-xs font-semibold text-ink/50">
                    Rating
                    <select value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: e.target.value })}
                      className="ml-2 rounded-lg border border-jade-100 px-2 py-1 text-sm">
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
                    </select>
                  </label>
                  <textarea rows={3} placeholder="How was your stay?" value={reviewForm.comment}
                    onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                    className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none" />
                  <button onClick={() => sendReview(b)}
                    className="rounded-full bg-jade-500 px-4 py-2 text-xs font-semibold text-white hover:bg-jade-600">
                    Submit review
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

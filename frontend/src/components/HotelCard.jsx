import React from 'react';
import { Link } from 'react-router-dom';

export default function HotelCard({ hotel, to }) {
  return (
    <Link
      to={to || `/hotels/${hotel._id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-jade-100 bg-white transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-jade-900/5"
    >
      <div className="flex h-40 items-center justify-center bg-gradient-to-br from-jade-100 to-jade-50 text-jade-400">
        <span className="font-display text-3xl">{hotel.name.charAt(0)}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-semibold leading-snug text-ink">{hotel.name}</h3>
          {hotel.avgRating > 0 && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-marigold-500/10 px-2 py-0.5 text-xs font-semibold text-marigold-600">
              ★ {hotel.avgRating}
            </span>
          )}
        </div>
        <p className="text-sm text-ink/50">{hotel.location?.city}</p>
        {hotel.amenities?.length > 0 && (
          <p className="line-clamp-1 text-xs text-ink/40">{hotel.amenities.slice(0, 3).join(' · ')}</p>
        )}
        <div className="mt-auto flex items-baseline justify-between pt-2">
          {hotel.fromPrice ? (
            <p className="text-sm text-ink/60">
              from <span className="font-display text-lg font-semibold text-jade-700">₹{hotel.fromPrice}</span>
              <span className="text-xs">/night</span>
            </p>
          ) : (
            <span />
          )}
          <span className="text-xs font-medium text-jade-600 opacity-0 transition group-hover:opacity-100">
            View →
          </span>
        </div>
      </div>
    </Link>
  );
}

import React from 'react';

export default function RoomCard({ room, quantity, onQuantityChange }) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-jade-100 bg-white p-5 sm:flex-row sm:items-center">
      <div>
        <h4 className="font-display text-lg font-semibold text-ink">{room.name}</h4>
        <p className="mt-0.5 text-sm text-ink/50">{room.description}</p>
        {room.features?.length > 0 && (
          <p className="mt-1 text-xs text-ink/40">{room.features.join(' · ')}</p>
        )}
        {room.lowStock && (
          <p className="mt-1 text-xs font-medium text-marigold-600">
            Only {room.availableUnits} room{room.availableUnits > 1 ? 's' : ''} left for your dates
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <p className="font-display text-xl font-semibold text-jade-700">
          ₹{room.basePricePerNight}
          <span className="text-xs font-sans font-normal text-ink/40"> /night</span>
        </p>
        {room.availableUnits === 0 ? (
          <span className="text-xs font-medium text-ink/40">Sold out for these dates</span>
        ) : (
          <select
            value={quantity}
            onChange={(e) => onQuantityChange(room._id, Number(e.target.value))}
            className="rounded-lg border border-jade-100 px-3 py-1.5 text-sm focus:border-jade-400 focus:outline-none"
          >
            <option value={0}>Add room</option>
            {Array.from({ length: Math.min(room.availableUnits, 5) }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n} room{n > 1 ? 's' : ''}</option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

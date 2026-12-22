import React from 'react';

const AMENITIES = ['Wi-Fi', 'Parking', 'Pool', 'Gym', 'Restaurant', 'Spa', 'Airport Shuttle'];

export default function FilterSidebar({ filters, onChange }) {
  const toggleAmenity = (amenity) => {
    const current = filters.amenities ? filters.amenities.split(',').filter(Boolean) : [];
    const next = current.includes(amenity) ? current.filter((a) => a !== amenity) : [...current, amenity];
    onChange({ ...filters, amenities: next.join(',') });
  };

  return (
    <aside className="w-full shrink-0 space-y-6 rounded-2xl border border-jade-100 bg-white p-5 sm:w-64">
      <div>
        <h4 className="mb-2 text-sm font-semibold text-ink">Price per night</h4>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Min"
            value={filters.minPrice || ''}
            onChange={(e) => onChange({ ...filters, minPrice: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-2 py-1.5 text-sm focus:border-jade-400 focus:outline-none"
          />
          <span className="text-ink/30">–</span>
          <input
            type="number"
            placeholder="Max"
            value={filters.maxPrice || ''}
            onChange={(e) => onChange({ ...filters, maxPrice: e.target.value })}
            className="w-full rounded-lg border border-jade-100 px-2 py-1.5 text-sm focus:border-jade-400 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-sm font-semibold text-ink">Minimum rating</h4>
        <div className="flex flex-wrap gap-2">
          {[4.5, 4, 3.5].map((r) => (
            <button
              key={r}
              onClick={() => onChange({ ...filters, minRating: filters.minRating === String(r) ? '' : String(r) })}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                filters.minRating === String(r)
                  ? 'border-jade-500 bg-jade-500 text-white'
                  : 'border-jade-100 text-ink/60 hover:border-jade-300'
              }`}
            >
              {r}+
            </button>
          ))}
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-sm font-semibold text-ink">Amenities</h4>
        <div className="space-y-1.5">
          {AMENITIES.map((a) => {
            const active = (filters.amenities || '').split(',').includes(a);
            return (
              <label key={a} className="flex cursor-pointer items-center gap-2 text-sm text-ink/70">
                <input type="checkbox" checked={active} onChange={() => toggleAmenity(a)} className="accent-jade-500" />
                {a}
              </label>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

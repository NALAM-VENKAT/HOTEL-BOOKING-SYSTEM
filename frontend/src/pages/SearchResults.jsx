import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { searchHotels } from '../api/hotels';
import HotelCard from '../components/HotelCard';
import FilterSidebar from '../components/FilterSidebar';

export default function SearchResults() {
  const [params, setParams] = useSearchParams();
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('');

  const city = params.get('city') || '';
  const q = params.get('q') || '';
  const checkIn = params.get('checkIn');
  const checkOut = params.get('checkOut');
  const guests = params.get('guests');

  const filters = {
    minPrice: params.get('minPrice') || '',
    maxPrice: params.get('maxPrice') || '',
    minRating: params.get('minRating') || '',
    amenities: params.get('amenities') || '',
  };

  const updateFilters = (next) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p);
  };

  useEffect(() => {
    setLoading(true);
    searchHotels({ city, q, ...filters, sort })
      .then((res) => setHotels(res.data))
      .catch(() => setHotels([]))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, sort]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            {city ? `Stays in ${city}` : q ? `Stays matching “${q}”` : 'All stays'}
          </h1>
          {checkIn && checkOut && (
            <p className="mt-1 text-sm text-ink/50">{checkIn} → {checkOut} · {guests || 1} guest(s)</p>
          )}
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value)}
          className="rounded-lg border border-jade-100 px-3 py-2 text-sm focus:border-jade-400 focus:outline-none">
          <option value="">Recommended</option>
          <option value="price_asc">Price — Low to High</option>
          <option value="price_desc">Price — High to Low</option>
          <option value="rating_desc">Rating — High to Low</option>
          <option value="popular">Most Popular</option>
        </select>
      </div>

      <div className="flex flex-col gap-6 sm:flex-row">
        <FilterSidebar filters={filters} onChange={updateFilters} />

        <div className="flex-1">
          {loading ? (
            <p className="py-16 text-center text-ink/40">Searching...</p>
          ) : hotels.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-jade-200 py-16 text-center text-ink/40">
              No hotels match these filters yet. Try widening your search.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {hotels.map((h) => (
                <HotelCard
                  key={h._id}
                  hotel={h}
                  to={`/hotels/${h._id}?checkIn=${checkIn || ''}&checkOut=${checkOut || ''}&guests=${guests || 1}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

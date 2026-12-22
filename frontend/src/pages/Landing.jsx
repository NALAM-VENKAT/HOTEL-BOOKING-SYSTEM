import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFeaturedHotels, getPopularDestinations, autocomplete } from '../api/hotels';
import HotelCard from '../components/HotelCard';

import { todayPlus, addDays } from '../utils/dates';

export default function Landing() {
  const navigate = useNavigate();
  const [destination, setDestination] = useState('');
  const [checkIn, setCheckIn] = useState(todayPlus(7));
  const [checkOut, setCheckOut] = useState(todayPlus(10));
  const [guests, setGuests] = useState(2);
  const [suggestions, setSuggestions] = useState({ destinations: [], hotels: [] });
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [featured, setFeatured] = useState([]);
  const [destinations, setDestinations] = useState([]);

  useEffect(() => {
    getFeaturedHotels().then((res) => setFeatured(res.data)).catch(() => {});
    getPopularDestinations().then((res) => setDestinations(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (destination.length < 2) {
      setSuggestions({ destinations: [], hotels: [] });
      return;
    }
    const t = setTimeout(() => {
      autocomplete(destination).then((res) => setSuggestions(res.data)).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [destination]);

  const submitSearch = (e) => {
    e?.preventDefault();
    navigate(`/search?q=${encodeURIComponent(destination.trim())}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`);
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-jade-900 text-white">
        <div className="absolute inset-0 opacity-[0.07]" style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }} />
        <div className="relative mx-auto max-w-6xl px-6 py-20">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-marigold-400">
            Where to next
          </p>
          <h1 className="max-w-2xl font-display text-4xl font-semibold leading-tight sm:text-5xl">
            Find a stay that fits the trip, not the other way around.
          </h1>
          <p className="mt-4 max-w-lg text-jade-100/80">
            Compare rooms, bundle the extras that matter, and book with confidence — no surprise inventory, no double-booking.
          </p>

          <form onSubmit={submitSearch} className="relative mt-8 rounded-2xl bg-white p-3 shadow-2xl shadow-black/20 sm:p-4">
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
              <div className="relative">
                <label className="mb-1 block text-xs font-semibold text-ink/50">Destination or hotel</label>
                <input
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  placeholder="Hyderabad, Goa, Hotel XYZ..."
                  className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm text-ink focus:border-jade-400 focus:outline-none"
                />
                {showSuggestions && (suggestions.destinations.length > 0 || suggestions.hotels.length > 0) && (
                  <div className="absolute left-0 right-0 top-full z-10 mt-1 rounded-xl border border-jade-100 bg-white p-2 text-left shadow-lg">
                    {suggestions.destinations.length > 0 && (
                      <div className="mb-1">
                        <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-ink/40">Destinations</p>
                        {suggestions.destinations.map((d) => (
                          <button key={d} type="button" onMouseDown={() => setDestination(d)}
                            className="block w-full rounded-lg px-2 py-1.5 text-left text-sm text-ink hover:bg-jade-50">
                            {d}
                          </button>
                        ))}
                      </div>
                    )}
                    {suggestions.hotels.length > 0 && (
                      <div>
                        <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-ink/40">Hotels</p>
                        {suggestions.hotels.map((h) => (
                          <button key={h._id} type="button" onMouseDown={() => navigate(`/hotels/${h._id}`)}
                            className="block w-full rounded-lg px-2 py-1.5 text-left text-sm text-ink hover:bg-jade-50">
                            {h.name} <span className="text-ink/40">· {h.location?.city}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink/50">Check-in</label>
                <input type="date" value={checkIn} min={todayPlus(0)}
                  onChange={(e) => {
                    setCheckIn(e.target.value);
                    if (e.target.value && checkOut <= e.target.value) setCheckOut(addDays(e.target.value, 1));
                  }}
                  className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm text-ink focus:border-jade-400 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink/50">Check-out</label>
                <input type="date" value={checkOut} min={addDays(checkIn, 1)} onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm text-ink focus:border-jade-400 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink/50">Guests</label>
                <input type="number" min={1} value={guests} onChange={(e) => setGuests(e.target.value)}
                  className="w-full rounded-lg border border-jade-100 px-3 py-2 text-sm text-ink focus:border-jade-400 focus:outline-none" />
              </div>
              <button type="submit"
                className="rounded-lg bg-marigold-500 px-6 py-2 text-sm font-semibold text-ink transition hover:bg-marigold-400 sm:self-end">
                Search
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Popular destinations */}
      {destinations.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 py-14">
          <h2 className="font-display text-2xl font-semibold text-ink">Popular destinations</h2>
          <div className="mt-5 flex flex-wrap gap-3">
            {destinations.map((d) => (
              <button key={d.city} onClick={() => navigate(`/search?city=${encodeURIComponent(d.city)}`)}
                className="rounded-full border border-jade-100 bg-white px-4 py-2 text-sm font-medium text-ink/70 transition hover:border-jade-400 hover:text-jade-700">
                {d.city} <span className="text-ink/30">· {d.hotelCount}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured hotels */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 pb-20">
          <h2 className="font-display text-2xl font-semibold text-ink">Featured stays</h2>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((h) => <HotelCard key={h._id} hotel={h} />)}
          </div>
        </section>
      )}
    </div>
  );
}

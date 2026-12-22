import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 border-b border-jade-100 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-jade-500 font-display text-sm font-semibold text-white">
            S
          </span>
          <span className="font-display text-xl font-semibold tracking-tight text-jade-700">StayHub</span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-ink/70 md:flex">
          <Link to="/" className="hover:text-jade-600">Search</Link>
          {user?.role === 'customer' && (
            <Link to="/dashboard" className="hover:text-jade-600">My bookings</Link>
          )}
          {user?.role === 'hotel_admin' && (
            <Link to="/hotel-admin" className="hover:text-jade-600">Property dashboard</Link>
          )}
          {user?.role === 'platform_admin' && (
            <Link to="/platform-admin" className="hover:text-jade-600">Admin console</Link>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden text-sm text-ink/60 sm:inline">Hi, {user.name.split(' ')[0]}</span>
              <button
                onClick={() => { logout(); navigate('/'); }}
                className="rounded-full border border-jade-500 px-4 py-1.5 text-sm font-medium text-jade-700 transition hover:bg-jade-50"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-ink/70 hover:text-jade-600">Log in</Link>
              <Link
                to="/register"
                className="rounded-full bg-jade-500 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-jade-600"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

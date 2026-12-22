import React from 'react';

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-jade-100 bg-jade-900 text-jade-50">
      <div className="mx-auto max-w-6xl px-6 py-10 text-sm">
        <div className="flex flex-col justify-between gap-6 sm:flex-row">
          <div>
            <p className="font-display text-lg font-semibold">StayHub</p>
            <p className="mt-1 max-w-xs text-jade-100/70">
              Search, compare, and book stays across your favourite destinations.
            </p>
          </div>
          <div className="text-jade-100/60">
            <p>Built as a full-stack learning project.</p>
            <p>© {new Date().getFullYear()} StayHub</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

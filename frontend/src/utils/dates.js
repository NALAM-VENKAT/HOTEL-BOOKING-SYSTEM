// Dates are handled as local calendar days ("YYYY-MM-DD"). Using
// toISOString() would convert to UTC and can shift the day by one.
const pad = (n) => String(n).padStart(2, '0');

export const toLocalISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayPlus = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toLocalISO(d);
};

// add whole days to a "YYYY-MM-DD" string
export const addDays = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number);
  return toLocalISO(new Date(y, m - 1, d + days));
};

export const nightsBetween = (checkIn, checkOut) => {
  const [y1, m1, d1] = checkIn.split('-').map(Number);
  const [y2, m2, d2] = checkOut.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
};

// "2026-03-15T00:00:00.000Z" or "2026-03-15" -> "15 Mar 2026" (the stored day, not shifted by timezone)
export const formatDay = (value) => {
  if (!value) return '';
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

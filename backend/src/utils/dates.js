const ApiError = require('./ApiError');

const DATE_RE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/;

function parseDate(value, label) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) {
    throw new ApiError(400, `${label} must be a date like 2026-03-15`);
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new ApiError(400, `${label} is not a valid date`);
  // reject rollovers such as 2026-02-31
  if (value.length === 10 && d.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, `${label} is not a valid date`);
  }
  return d;
}

/** Validates a stay: well-formed dates, check-in not in the past, check-out after check-in. */
function parseStayDates(checkIn, checkOut) {
  const inDate = parseDate(checkIn, 'checkIn');
  const outDate = parseDate(checkOut, 'checkOut');
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (inDate < today) throw new ApiError(400, 'checkIn cannot be in the past');
  if (outDate <= inDate) throw new ApiError(400, 'checkOut must be after checkIn');
  return { checkIn: inDate, checkOut: outDate };
}

module.exports = { parseDate, parseStayDates };

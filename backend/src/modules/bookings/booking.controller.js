const mongoose = require('mongoose');
const Booking = require('../../models/Booking');
const BookingRoom = require('../../models/BookingRoom');
const RoomType = require('../../models/RoomType');
const Service = require('../../models/Service');
const Hotel = require('../../models/Hotel');
const Review = require('../../models/Review');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { createHold, releaseHold, convertHold } = require('../inventory-holds/hold.service');
const { nightsBetween, priceService, calculateTaxes } = require('./pricing.util');
const { parseStayDates } = require('../../utils/dates');
const { runInTransaction } = require('../../utils/transaction');
const Payment = require('../../models/Payment');

const CANCEL_WINDOW_MS = 24 * 60 * 60 * 1000; // free cancellation up to 24h before check-in

/**
 * POST /api/bookings
 * body: {
 *   hotelId, checkIn, checkOut, guests,
 *   rooms: [ { roomTypeId, quantity, services: [{ serviceId, quantity }] } ]
 * }
 *
 * Creates temporary inventory holds for every room line (atomically per line),
 * prices the whole booking, and creates the Booking + BookingRoom documents
 * in status 'pending_payment'. If ANY room line fails to get a hold (e.g.
 * sold out), all holds created so far in this request are rolled back.
 */
function requirePositiveInt(value, label) {
  if (!Number.isInteger(value) || value < 1) {
    throw new ApiError(400, `${label} must be a positive whole number`);
  }
}

const createBooking = asyncHandler(async (req, res) => {
  const { hotelId, checkIn, checkOut, guests, rooms } = req.body;

  if (!hotelId || !checkIn || !checkOut || !rooms || !rooms.length) {
    throw new ApiError(400, 'hotelId, checkIn, checkOut and at least one room are required');
  }
  const stay = parseStayDates(checkIn, checkOut);
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  if (nights < 1) throw new ApiError(400, 'checkOut must be after checkIn');

  const guestCount = guests === undefined ? 1 : guests;
  requirePositiveInt(guestCount, 'guests');
  if (!Array.isArray(rooms)) throw new ApiError(400, 'rooms must be an array');
  for (const line of rooms) {
    if (!line || typeof line !== 'object') throw new ApiError(400, 'Invalid room line');
    if (line.quantity !== undefined) requirePositiveInt(line.quantity, 'room quantity');
    if (line.services !== undefined && !Array.isArray(line.services)) {
      throw new ApiError(400, 'services must be an array');
    }
    for (const svc of line.services || []) {
      if (svc.quantity !== undefined) requirePositiveInt(svc.quantity, 'service quantity');
    }
  }

  if (!mongoose.isValidObjectId(hotelId)) throw new ApiError(400, 'Invalid hotelId');
  const hotel = await Hotel.findById(hotelId);
  if (!hotel || hotel.status !== 'approved') throw new ApiError(404, 'Hotel not found');

  // Some units are charged once for the whole booking; they must not be
  // attached to several room lines or they would be billed repeatedly.
  const WHOLE_BOOKING_UNITS = ['PER_BOOKING', 'PER_GUEST', 'PER_NIGHT'];
  const wholeBookingSeen = new Set();
  let capacity = 0; // total guests the selected rooms can hold

  const createdHolds = [];
  let bookingExpiresAt = null;
  const bookingRoomsData = [];
  let roomsTotal = 0;
  let servicesTotal = 0;

  try {
    for (const line of rooms) {
      const roomType = mongoose.isValidObjectId(line.roomTypeId)
        ? await RoomType.findById(line.roomTypeId)
        : null;
      if (!roomType || !roomType.isActive || String(roomType.hotel) !== String(hotel._id)) {
        throw new ApiError(404, `Room type ${line.roomTypeId} not found for this hotel`);
      }

      const quantity = line.quantity || 1;
      capacity += (roomType.maxOccupancy || 1) * quantity;

      // this is the atomic, race-condition-safe step (section 18)
      const hold = await createHold({
        roomTypeId: roomType._id,
        quantity,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        customerId: req.user._id,
      });
      createdHolds.push(hold._id);
      if (!bookingExpiresAt || hold.expiresAt < bookingExpiresAt) bookingExpiresAt = hold.expiresAt;

      const roomSubtotal = roomType.basePricePerNight * quantity * nights;
      roomsTotal += roomSubtotal;

      // price attached services for this room line
      const serviceLines = [];
      for (const svcReq of line.services || []) {
        const service = mongoose.isValidObjectId(svcReq.serviceId)
          ? await Service.findById(svcReq.serviceId)
          : null;
        if (!service || !service.isActive || String(service.hotel) !== String(hotel._id)) {
          throw new ApiError(400, `Service ${svcReq.serviceId} is not available at this hotel`);
        }
        if (WHOLE_BOOKING_UNITS.includes(service.pricingUnit)) {
          if (wholeBookingSeen.has(String(service._id))) {
            throw new ApiError(400, `Service ${service.name} can only be added once per booking`);
          }
          wholeBookingSeen.add(String(service._id));
        }
        const { unitPrice, subtotal } = priceService(service, {
          roomQuantity: quantity,
          guests: guestCount,
          nights,
          serviceQty: svcReq.quantity || 1,
        });
        servicesTotal += subtotal;
        serviceLines.push({ service: service._id, quantity: svcReq.quantity || 1, unitPrice, subtotal });
      }

      bookingRoomsData.push({
        roomType: roomType._id,
        quantity,
        pricePerNight: roomType.basePricePerNight,
        nights,
        subtotal: roomSubtotal,
        services: serviceLines,
      });
    }

    if (guestCount > capacity) {
      throw new ApiError(400, `Selected rooms hold at most ${capacity} guest(s); you have ${guestCount}`);
    }

    const taxes = calculateTaxes(roomsTotal + servicesTotal);
    const grandTotal = roomsTotal + servicesTotal + taxes;

    // booking and its room lines are written together or not at all
    const { booking, bookingRooms } = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const [created] = await Booking.create(
        [{
          customer: req.user._id,
          hotel: hotel._id,
          checkIn: stay.checkIn,
          checkOut: stay.checkOut,
          guests: guestCount,
          pricing: { roomsTotal, servicesTotal, taxes, grandTotal },
          status: 'pending_payment',
          inventoryHolds: createdHolds,
          expiresAt: bookingExpiresAt,
        }],
        opts
      );
      const lines = await BookingRoom.insertMany(
        bookingRoomsData.map((br) => ({ ...br, booking: created._id })),
        opts
      );
      return { booking: created, bookingRooms: lines };
    });

    res.status(201).json({ success: true, data: { booking, rooms: bookingRooms } });
  } catch (err) {
    // roll back any holds already created in this request before failing
    await Promise.all(createdHolds.map((id) => releaseHold(id)));
    throw err;
  }
});

const getMyBookings = asyncHandler(async (req, res) => {
  const bookings = await Booking.find({ customer: req.user._id })
    .populate('hotel', 'name location images')
    .sort('-createdAt')
    .lean();
  const reviewed = new Set(
    (await Review.find({ booking: { $in: bookings.map((b) => b._id) } }).select('booking')).map((r) => String(r.booking))
  );
  bookings.forEach((b) => { b.reviewed = reviewed.has(String(b._id)); });
  res.json({ success: true, data: bookings });
});

const getBookingById = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('hotel');
  if (!booking) throw new ApiError(404, 'Booking not found');
  const isOwnerOfHotel =
    req.user.role === 'hotel_admin' && String(booking.hotel && booking.hotel.owner) === String(req.user._id);
  if (
    String(booking.customer) !== String(req.user._id) &&
    req.user.role !== 'platform_admin' &&
    !isOwnerOfHotel
  ) {
    throw new ApiError(403, 'Not authorized to view this booking');
  }
  const rooms = await BookingRoom.find({ booking: booking._id }).populate('roomType');
  res.json({ success: true, data: { booking, rooms } });
});

/**
 * PATCH /api/bookings/:id/cancel
 * Releases converted holds is not needed (booking already confirmed removes
 * the need for holds), but we record cancellation and free the room by
 * simply flipping status - availability.service.js excludes cancelled
 * bookings from its overlap query automatically.
 */
const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (String(booking.customer) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized to cancel this booking');
  }
  if (!['pending_payment', 'confirmed'].includes(booking.status)) {
    throw new ApiError(400, `Booking cannot be cancelled from status '${booking.status}'`);
  }

  const wasConfirmed = booking.status === 'confirmed';
  if (wasConfirmed && booking.checkIn.getTime() - Date.now() < CANCEL_WINDOW_MS) {
    throw new ApiError(400, 'Confirmed bookings can only be cancelled up to 24 hours before check-in');
  }
  booking.status = 'cancelled';
  booking.cancellation = {
    cancelledAt: new Date(),
    reason: req.body.reason || 'Cancelled by customer',
    refundAmount: wasConfirmed ? booking.pricing.grandTotal : 0,
  };
  booking.expiresAt = undefined;
  await booking.save();
  await Promise.all((booking.inventoryHolds || []).map((id) => releaseHold(id)));
  if (wasConfirmed) {
    await Payment.updateMany({ booking: booking._id, status: 'success' }, { $set: { status: 'refunded' } });
  }

  res.json({ success: true, data: booking });
});

module.exports = { createBooking, getMyBookings, getBookingById, cancelBooking };

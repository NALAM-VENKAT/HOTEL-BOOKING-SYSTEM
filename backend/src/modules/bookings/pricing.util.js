const MS_PER_NIGHT = 24 * 60 * 60 * 1000;

function nightsBetween(checkIn, checkOut) {
  return Math.round((new Date(checkOut) - new Date(checkIn)) / MS_PER_NIGHT);
}

/**
 * Prices a single service line based on its pricingUnit (spec section 15).
 *   PER_BOOKING       -> price x 1
 *   PER_ROOM           -> price x roomQuantity
 *   PER_GUEST          -> price x guests
 *   PER_NIGHT          -> price x nights
 *   PER_ROOM_PER_NIGHT -> price x roomQuantity x nights
 */
function priceService(service, { roomQuantity = 1, guests = 1, nights = 1, serviceQty = 1 }) {
  let unitMultiplier = 1;
  switch (service.pricingUnit) {
    case 'PER_BOOKING':
      unitMultiplier = 1;
      break;
    case 'PER_ROOM':
      unitMultiplier = roomQuantity;
      break;
    case 'PER_GUEST':
      unitMultiplier = guests;
      break;
    case 'PER_NIGHT':
      unitMultiplier = nights;
      break;
    case 'PER_ROOM_PER_NIGHT':
      unitMultiplier = roomQuantity * nights;
      break;
    default:
      unitMultiplier = 1;
  }
  const subtotal = service.price * unitMultiplier * serviceQty;
  return { unitPrice: service.price, subtotal };
}

const TAX_RATE = 0.12; // flat 12% - placeholder until real tax rules are defined

function calculateTaxes(subtotal) {
  return Math.round(subtotal * TAX_RATE * 100) / 100;
}

module.exports = { nightsBetween, priceService, calculateTaxes, TAX_RATE };

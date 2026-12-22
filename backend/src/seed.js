// Quick dev seed script: creates one platform admin, one hotel admin with an
// approved hotel, two room types, and two services, so the frontend has
// something to show immediately. Run with: npm run seed
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Hotel = require('./models/Hotel');
const RoomType = require('./models/RoomType');
const Service = require('./models/Service');
const Booking = require('./models/Booking');
const BookingRoom = require('./models/BookingRoom');
const InventoryHold = require('./models/InventoryHold');
const Payment = require('./models/Payment');
const Review = require('./models/Review');

async function seed() {
  // This script wipes the database. Never let it run against production by accident.
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    console.error('[seed] refusing to run with NODE_ENV=production (pass --force if you really mean it)');
    process.exit(1);
  }
  await connectDB();
  console.log('[seed] clearing existing demo data...');
  await Promise.all(
    [User, Hotel, RoomType, Service, Booking, BookingRoom, InventoryHold, Payment, Review].map((m) => m.deleteMany({}))
  );

  const platformAdmin = await User.create({
    name: 'Platform Admin',
    email: 'admin@platform.com',
    password: 'password123',
    role: 'platform_admin',
  });

  const hotelAdmin = await User.create({
    name: 'Hyderabad Grand Owner',
    email: 'owner@hotel.com',
    password: 'password123',
    role: 'hotel_admin',
  });

  const hotel = await Hotel.create({
    name: 'The Grand Hyderabad',
    description: 'A luxury stay in the heart of Hyderabad with skyline views and a rooftop pool.',
    owner: hotelAdmin._id,
    location: { city: 'Hyderabad', address: 'Banjara Hills, Hyderabad' },
    images: [],
    amenities: ['Wi-Fi', 'Pool', 'Parking', 'Gym', 'Restaurant'],
    starRating: 5,
    status: 'approved',
    isFeatured: true, // rating and review count start at 0 and come from real reviews
  });

  hotelAdmin.managedHotel = hotel._id;
  await hotelAdmin.save();

  const deluxe = await RoomType.create({
    hotel: hotel._id,
    name: 'Deluxe King Room',
    description: 'Spacious room with a king bed and city view.',
    bedType: 'King',
    maxOccupancy: 2,
    basePricePerNight: 4500,
    totalUnits: 5,
    features: ['Air Conditioning', 'Work Desk', 'Balcony'],
  });

  const twin = await RoomType.create({
    hotel: hotel._id,
    name: 'Standard Twin Room',
    description: 'Comfortable twin room, great for friends or colleagues travelling together.',
    bedType: 'Twin',
    maxOccupancy: 2,
    basePricePerNight: 3200,
    totalUnits: 8,
    features: ['Air Conditioning'],
  });

  await Service.create([
    { hotel: hotel._id, name: 'Airport Pickup', price: 800, pricingUnit: 'PER_BOOKING' },
    { hotel: hotel._id, name: 'Breakfast', price: 400, pricingUnit: 'PER_GUEST' },
    { hotel: hotel._id, name: 'Extra Bed', price: 600, pricingUnit: 'PER_ROOM' },
    { hotel: hotel._id, name: 'Parking', price: 150, pricingUnit: 'PER_NIGHT' },
  ]);

  console.log('[seed] done. Demo accounts:');
  console.log('  platform admin -> admin@platform.com / password123');
  console.log('  hotel admin    -> owner@hotel.com / password123');
  console.log(`  hotel id       -> ${hotel._id}`);
  console.log(`  room types     -> Deluxe: ${deluxe._id}, Twin: ${twin._id}`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[seed] failed:', err);
  process.exit(1);
});

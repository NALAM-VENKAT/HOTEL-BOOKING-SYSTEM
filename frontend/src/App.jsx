import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import SearchResults from './pages/SearchResults';
import HotelDetails from './pages/HotelDetails';
import BookingReview from './pages/BookingReview';
import Payment from './pages/Payment';
import CustomerDashboard from './pages/CustomerDashboard';
import HotelAdminDashboard from './pages/HotelAdminDashboard';
import PlatformAdminDashboard from './pages/PlatformAdminDashboard';

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/search" element={<SearchResults />} />
          <Route path="/hotels/:id" element={<HotelDetails />} />

          <Route path="/booking-review" element={
            <ProtectedRoute roles={['customer']}><BookingReview /></ProtectedRoute>
          } />
          <Route path="/payment/:bookingId" element={
            <ProtectedRoute roles={['customer']}><Payment /></ProtectedRoute>
          } />
          <Route path="/dashboard" element={
            <ProtectedRoute roles={['customer']}><CustomerDashboard /></ProtectedRoute>
          } />
          <Route path="/hotel-admin" element={
            <ProtectedRoute roles={['hotel_admin']}><HotelAdminDashboard /></ProtectedRoute>
          } />
          <Route path="/platform-admin" element={
            <ProtectedRoute roles={['platform_admin']}><PlatformAdminDashboard /></ProtectedRoute>
          } />

          <Route path="*" element={
            <div className="py-24 text-center text-ink/40">Page not found.</div>
          } />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { UserProvider, useUser } from './contexts/UserContext';

// Components
import LoadingScreen from './components/LoadingScreen';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './components/DashboardLayout';
import PetHistoryProfile from './pages/Pethistoryprofile/Pethistoryprofile';

// Public Pages (Original)
import Home from './pages/Home/Home';
import Login from './pages/Login/Login';
import Signup from './pages/Login/Signup/Signup';
import VerifyOTP from './pages/Login/VerifyOTP/VerifyOTP';
import VerifyPhoneOTP from './pages/VerifyPhoneOTP/VerifyPhoneOTP';
import ForgotPassword from './pages/Login/ForgotPassword/ForgotPassword';
import ResetPassword from './pages/Login/ResetPassword/ResetPassword';
import Editprofile from './pages/Editprofile/Editprofile';
import GroomingService from './pages/GroomingService/GroomingService'; 
import PetBoarding from './pages/PetBoarding/PetBoarding';
import AboutContact from './pages/About us/AboutContact';
import YourPets from "./pages/YourPets/YourPets";
import WaitingApproval from './pages/AdminDashboard/Waitingapproval ';


// Dashboard Pages
import StaffDashboard from './pages/StaffDashboard/StaffDashboard';
import StaffZoneManagement from './pages/StaffDashboard/StaffZoneManagement';
import AdminDashboard from './pages/AdminDashboard/AdminDashboard';
import NotificationsPage from './pages/AdminDashboard/NotificationsPage';
import PetManagement from './pages/AdminDashboard/PetManagement';
import ZoneManagement from './pages/AdminDashboard/ZoneManagement';
import PetStatusManagement from './pages/AdminDashboard/PetStatusManagement';
import BookingsManagement from './pages/BookingsManagement/BookingsManagement';
import CheckInOut from './pages/CheckInOut/CheckInOut';
import WalkInBooking from './pages/WalkInBooking/WalkInBooking';
import AdminBookingHistory from './pages/AdminBookingHistory/AdminBookingHistory';
import PromotionManagement from './pages/AdminDashboard/PromotionManagement';
import AdditionalChargesPayment from './pages/AdditionalChargesPayment/AdditionalChargesPayment';

import './App.css';

import AdminManageusers from './pages/AdminDashboard/AdminManageusers';

// Redirect component based on user role
const RoleBasedRedirect = () => {
  const { user, loading } = useUser();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/page/login" replace />;
  }

  if (user.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  } else if (user.role === 'staff') {
    return <Navigate to="/staff/dashboard" replace />;
  } else {
    return <Navigate to="/home" replace />;
  }
};

function AppContent() {
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    // แสดง Loading Screen 1 วินาที
    const timer = setTimeout(() => {
      setInitialLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  // แสดง Loading Screen ก่อน
  if (initialLoading) {
    return <LoadingScreen />;
  }

  return (
    <Router>
      <Routes>
        {/* ============ ORIGINAL ROUTES ============ */}
        <Route path="/" element={<Navigate to="/home" />} />
        <Route path="/home" element={<Home />} />
        <Route path="/page/login" element={<Login />} />
        <Route path="/page/signup" element={<Signup />} />
        <Route path="/page/verify-otp" element={<VerifyOTP />} />
        <Route path="/page/verify-phone-otp" element={<VerifyPhoneOTP />} />
        <Route path="/page/forgot-password" element={<ForgotPassword />} />
        <Route path="/page/reset-password" element={<ResetPassword />} />
        <Route path="/page/edit-profile" element={<Editprofile />} />
        <Route path="/page/grooming-service" element={<GroomingService />} />
        <Route path="/page/about-contact" element={<AboutContact />} />
        <Route path="/page/pet-boarding" element={<PetBoarding />} />
        <Route
          path="/page/your-pets"
          element={
            <ProtectedRoute allowedRoles={["user"]}>
              <YourPets />
            </ProtectedRoute>
          }
        />
        <Route
          path="/page/pet-history"
          element={
            <ProtectedRoute allowedRoles={["user"]}>
              <PetHistoryProfile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/yourpets"
          element={
            <ProtectedRoute allowedRoles={["user"]}>
              <YourPets />
            </ProtectedRoute>
          }
        />
        <Route path="/payment/additional-charges/:bookingId" element={<AdditionalChargesPayment />} />

        {/* ============ HISTORY ROUTES (User Access) ============ */}
        <Route
          path="/history-pet"
          element={
            <ProtectedRoute allowedRoles={["user"]}>
              <YourPets />
            </ProtectedRoute>
          }
        />

        {/* ============ STAFF DASHBOARD ROUTES ============ */}
        <Route
          path="/staff"
          element={
            <ProtectedRoute allowedRoles={['staff']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/staff/dashboard" replace />} />
          <Route path="dashboard" element={<StaffDashboard />} />
          <Route path="waiting-approval" element={<WaitingApproval />} />
          <Route path="pets" element={<PetManagement />} />
          <Route path="zones" element={<StaffZoneManagement />} />
          <Route path="bookings" element={<BookingsManagement />} />
          <Route path="bookings/:id" element={<div className="p-6 text-center">Booking Details (Coming Soon)</div>} />
          <Route path="bookings/new" element={<WalkInBooking />} />
          <Route path="checkin" element={<CheckInOut />} />
          <Route path="booking-history" element={<AdminBookingHistory />} />
          {/* <Route path="history" element={<BookingHistoryPage />} /> */}
          <Route path="status" element={<PetStatusManagement />} />
          <Route path="customers" element={<AdminManageusers />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="AdminManageusers" element={<AdminManageusers />} />
          <Route path="โปรโมชั่น" element={<PromotionManagement />} />
        </Route>

        {/* ============ ADMIN DASHBOARD ROUTES ============ */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="bookings" element={<BookingsManagement />} />
          <Route path="waiting-approval" element={<WaitingApproval />} />
          <Route path="bookings/:id" element={<div className="p-6 text-center">Booking Details (Coming Soon)</div>} />
          <Route path="bookings/new" element={<WalkInBooking />} />
          <Route path="checkin" element={<CheckInOut />} />
          <Route path="zones" element={<ZoneManagement />} />
          <Route path="AdminManageusers" element={<AdminManageusers />} />
          <Route path="customers" element={<AdminManageusers />} />
          <Route path="pets" element={<PetManagement />} />
          <Route path="staff" element={<AdminManageusers />} />
          <Route path="staff/new" element={<div className="p-6 text-center">Add New Staff (Coming Soon)</div>} />
          <Route path="services" element={<div className="p-6 text-center">Services Management (Coming Soon)</div>} />
          <Route path="booking-history" element={<AdminBookingHistory />} />
          {/* <Route path="history" element={<div className="p-6 text-center">history(Coming Soon)</div>} /> */}
          <Route path="status" element={<PetStatusManagement />} />
          <Route path="reports" element={<div className="p-6 text-center">Reports & Analytics (Coming Soon)</div>} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="settings" element={<div className="p-6 text-center">System Settings (Coming Soon)</div>} />
          <Route path="โปรโมชั่น" element={<PromotionManagement />} />
        </Route>

        {/* ============ ROLE-BASED REDIRECT ============ */}
        <Route path="/dashboard" element={<RoleBasedRedirect />} />

        {/* ============ 404 NOT FOUND ============ */}
        <Route
          path="*"
          element={
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
              <div className="text-center">
                <h1 className="text-6xl font-bold text-gray-800 mb-4">404</h1>
                <p className="text-xl text-gray-600 mb-8">Page Not Found</p>
                <a
                  href="/home"
                  className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Go Home
                </a>
              </div>
            </div>
          }
        />
      </Routes>
    </Router>
  );
}

function App() {
  return (
    <UserProvider>
      <AppContent />
    </UserProvider>
  );
}

export default App;
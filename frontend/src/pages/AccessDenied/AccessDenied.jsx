import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { useUser } from '../../contexts/UserContext';

/**
 * AccessDenied Component
 * 
 * Displays when user doesn't have permission to access a page.
 * Shows user's current role and available actions.
 */
const AccessDenied = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useUser();

  // Determine available routes based on user role
  const getAvailableRoutes = () => {
    if (!user) {
      return {
        primaryRoute: '/home',
        primaryLabel: 'Go to Home',
        secondaryRoute: '/page/login',
        secondaryLabel: 'Login',
      };
    }

    switch (user.role) {
      case 'admin':
        return {
          primaryRoute: '/admin/dashboard',
          primaryLabel: 'Go to Admin Dashboard',
          secondaryRoute: '/admin/customers',
          secondaryLabel: 'Manage Users',
          tertiary: [
            { route: '/admin/bookings', label: 'Bookings' },
            { route: '/admin/zones', label: 'Zone Management' },
            { route: '/admin/pets', label: 'Pet Management' },
          ],
        };
      case 'staff':
        return {
          primaryRoute: '/staff/dashboard',
          primaryLabel: 'Go to Staff Dashboard',
          secondaryRoute: '/staff/customers',
          secondaryLabel: 'Manage Customers',
          tertiary: [
            { route: '/staff/bookings', label: 'Bookings' },
            { route: '/staff/zones', label: 'Zone Management' },
            { route: '/staff/checkin', label: 'Check-in/out' },
          ],
        };
      default:
        return {
          primaryRoute: '/home',
          primaryLabel: 'Go to Home',
          secondaryRoute: '/page/your-pets',
          secondaryLabel: 'Your Pets',
        };
    }
  };

  const routes = getAvailableRoutes();

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full border-l-4 border-red-500">
        {/* Icon */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-red-100 rounded-full mb-4">
            <ShieldAlert className="w-12 h-12 text-red-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800">Access Denied</h1>
          <p className="text-gray-600 mt-2">
            You don't have permission to access this page
          </p>
        </div>

        {/* User Info */}
        {user && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">Current Role:</span>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-blue-200 text-blue-800">
                {user.role === 'admin' && '👨‍💼 Administrator'}
                {user.role === 'staff' && '👷 Staff Member'}
                {user.role === 'user' && '👤 Customer'}
                {!['admin', 'staff', 'user'].includes(user.role) && user.role}
              </span>
            </div>
            <p className="text-sm text-gray-600">
              <strong>User:</strong> {user.displayName || user.username}
            </p>
          </div>
        )}

        {/* Information Box */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-gray-700 leading-relaxed">
            {user?.role === 'staff'
              ? 'Staff members can only access the Staff Dashboard and manage customer information. For other administrative tasks, please contact an administrator.'
              : user?.role === 'admin'
              ? 'You attempted to access a page that is restricted. If you believe this is an error, please check your permissions.'
              : 'You need to be logged in to access admin features. Please log in with an appropriate account.'}
          </p>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          {/* Primary Button */}
          <button
            onClick={() => navigate(routes.primaryRoute)}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
          >
            <Home className="w-5 h-5" />
            {routes.primaryRoute === '/home' ? 'Go to Home' : 'Go to Dashboard'}
          </button>

          {/* Secondary Button */}
          {routes.secondaryRoute && (
            <button
              onClick={() => navigate(routes.secondaryRoute)}
              className="w-full bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold py-2 px-4 rounded-lg transition-colors duration-200"
            >
              {routes.secondaryLabel}
            </button>
          )}

          {/* Back Button */}
          <button
            onClick={() => navigate(-1)}
            className="w-full border border-gray-300 hover:border-gray-400 text-gray-700 font-semibold py-2 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Go Back
          </button>
        </div>

        {/* Tertiary Links */}
        {routes.tertiary && routes.tertiary.length > 0 && (
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-3">
              Available Pages
            </p>
            <div className="space-y-2">
              {routes.tertiary.map((link) => (
                <button
                  key={link.route}
                  onClick={() => navigate(link.route)}
                  className="w-full text-left text-sm text-blue-600 hover:text-blue-800 font-medium py-2 px-3 rounded hover:bg-blue-50 transition-colors"
                >
                  • {link.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer Note */}
        <div className="mt-6 pt-6 border-t border-gray-200 text-center">
          <p className="text-xs text-gray-500">
            If you believe this is an error, please contact support.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AccessDenied;
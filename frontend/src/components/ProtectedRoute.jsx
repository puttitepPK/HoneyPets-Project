import React from 'react';
import { Navigate } from 'react-router-dom';
import { useUser } from '../contexts/UserContext';
import AccessDenied from '../pages/AccessDenied/AccessDenied';

/**
 * ProtectedRoute Component
 * 
 * Middleware component that checks:
 * 1. User is logged in
 * 2. User has appropriate role for the route
 * 
 * If user lacks permission, shows AccessDenied page (does not redirect)
 * This allows better UX feedback about why access is denied.
 */
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useUser();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Not logged in - redirect to login
  if (!user) {
    return <Navigate to="/page/login" replace />;
  }

  // User exists but doesn't have required role
  // Show Access Denied page instead of redirecting
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <AccessDenied />;
  }

  return children;
};

export default ProtectedRoute;
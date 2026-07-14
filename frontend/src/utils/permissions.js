/**
 * Permissions Utility - Role-based Access Control
 * 
 * Centralized permission checking for the application.
 * All permission logic is defined here for consistency and easy maintenance.
 */

// ============ ROLE DEFINITIONS ============

export const ROLES = {
  ADMIN: 'admin',
  STAFF: 'staff',
  USER: 'user',
};

// ============ PERMISSION CHECKS ============

/**
 * Check if user is an admin
 * @param {Object} user - User object from context
 * @returns {boolean}
 */
export const isAdmin = (user) => user?.role === ROLES.ADMIN;

/**
 * Check if user is staff
 * @param {Object} user - User object from context
 * @returns {boolean}
 */
export const isStaff = (user) => user?.role === ROLES.STAFF;

/**
 * Check if user is a regular user (customer)
 * @param {Object} user - User object from context
 * @returns {boolean}
 */
export const isCustomer = (user) => user?.role === ROLES.USER;

/**
 * Check if user has any of the allowed roles
 * @param {Object} user - User object from context
 * @param {string[]} allowedRoles - Array of allowed role strings
 * @returns {boolean}
 */
export const hasRole = (user, allowedRoles = []) => {
  if (!user) return false;
  return allowedRoles.includes(user.role);
};

// ============ PAGE ACCESS PERMISSIONS ============

/**
 * Check if user can access Admin Dashboard
 * @param {Object} user
 * @returns {boolean}
 */
export const canAccessAdminDashboard = (user) => isAdmin(user);

/**
 * Check if user can access Staff Dashboard
 * @param {Object} user
 * @returns {boolean}
 */
export const canAccessStaffDashboard = (user) => isStaff(user);

/**
 * Check if user can access AdminManageUsers page
 * @param {Object} user
 * @returns {boolean}
 */
export const canAccessManageUsers = (user) => isAdmin(user) || isStaff(user);

// ============ USER MANAGEMENT PERMISSIONS ============

/**
 * Check if user can view all user types (customers, staff, admins)
 * @param {Object} user - Current user
 * @returns {boolean}
 */
export const canViewAllUserTypes = (user) => isAdmin(user);

/**
 * Check if user can view only customers (staff restriction)
 * @param {Object} user - Current user
 * @returns {boolean}
 */
export const canViewOnlyCustomers = (user) => isStaff(user);

/**
 * Check if user can edit customers
 * @param {Object} user - Current user
 * @returns {boolean}
 */
export const canEditCustomers = (user) => isAdmin(user) || isStaff(user);

/**
 * Check if user can add customers
 * @param {Object} user - Current user
 * @returns {boolean}
 */
export const canAddCustomers = (user) => isAdmin(user) || isStaff(user);

/**
 * Check if user can delete customers
 * @param {Object} user - Current user
 * @returns {boolean}
 */
export const canDeleteCustomers = (user) => isAdmin(user);

/**
 * Check if user can view staff (read-only for staff users)
 * @param {Object} user - Current user
 * @returns {boolean}
 */
export const canViewStaff = (user) => isAdmin(user) || isStaff(user);

/**
 * Check if user can edit staff members
 * @param {Object} user - Current user
 * @returns {boolean}
 */
export const canEditStaff = (user) => isAdmin(user);

/**
 * Check if user can view admins (read-only for staff users)
 * @param {Object} user - Current user
 * @returns {boolean}
 */
export const canViewAdmins = (user) => isAdmin(user) || isStaff(user);

/**
 * Check if user can edit admins
 * @param {Object} user - Current user
 * @returns {boolean}
 */
export const canEditAdmins = (user) => isAdmin(user);

/**
 * Check if user can edit a specific other user
 * @param {Object} currentUser - Current user performing the action
 * @param {Object} targetUser - User being edited
 * @returns {boolean}
 */
export const canEditUser = (currentUser, targetUser) => {
  // Admin can edit anyone except themselves for role change
  if (isAdmin(currentUser)) {
    return true;
  }

  // Staff can only edit customers (users with role 'user')
  if (isStaff(currentUser)) {
    return targetUser?.role === ROLES.USER;
  }

  return false;
};

/**
 * Check if user can delete a specific other user
 * @param {Object} currentUser - Current user performing the action
 * @param {Object} targetUser - User being deleted
 * @returns {boolean}
 */
export const canDeleteUser = (currentUser, targetUser) => {
  // Only admin can delete
  if (!isAdmin(currentUser)) {
    return false;
  }

  // Admin cannot delete themselves
  if (currentUser._id === targetUser?._id) {
    return false;
  }

  return true;
};

/**
 * Check if user can change user role
 * @param {Object} currentUser - Current user
 * @param {Object} targetUser - User whose role is being changed
 * @param {string} newRole - New role being assigned
 * @returns {boolean}
 */
export const canChangeUserRole = (currentUser, targetUser, newRole) => {
  // Only admin can change roles
  if (!isAdmin(currentUser)) {
    return false;
  }

  // Admin cannot change their own role
  if (currentUser._id === targetUser?._id) {
    return false;
  }

  return true;
};

/**
 * Check if staff user can view a specific user type in read-only mode
 * @param {Object} currentUser - Current user (staff member)
 * @param {Object} targetUserRole - Role of the target user
 * @returns {boolean} - true if can view but not edit
 */
export const canViewUserReadOnly = (currentUser, targetUserRole) => {
  // Staff can view staff and admin users in read-only mode
  if (isStaff(currentUser)) {
    return [ROLES.STAFF, ROLES.ADMIN].includes(targetUserRole);
  }

  return false;
};

// ============ ACTION PERMISSION CHECKS ============

/**
 * Get permission details for UI rendering
 * @param {Object} user - Current user
 * @returns {Object} - Permission object
 */
export const getPermissions = (user) => {
  return {
    isAdmin: isAdmin(user),
    isStaff: isStaff(user),
    isCustomer: isCustomer(user),
    
    // Page access
    canAccessAdminDashboard: canAccessAdminDashboard(user),
    canAccessStaffDashboard: canAccessStaffDashboard(user),
    canAccessManageUsers: canAccessManageUsers(user),
    
    // User management
    canViewAllUserTypes: canViewAllUserTypes(user),
    canViewOnlyCustomers: canViewOnlyCustomers(user),
    canEditCustomers: canEditCustomers(user),
    canAddCustomers: canAddCustomers(user),
    canDeleteCustomers: canDeleteCustomers(user),
    canViewStaff: canViewStaff(user),
    canEditStaff: canEditStaff(user),
    canViewAdmins: canViewAdmins(user),
  };
};

/**
 * Check if a user type list should be hidden from current user
 * @param {Object} currentUser - Current user
 * @param {string} userType - Type of user list ('user', 'staff', 'admin')
 * @returns {boolean} - true if list should be hidden
 */
export const shouldHideUserList = (currentUser, userType) => {
  // Staff cannot see admin or staff user lists (they see them as read-only in modal)
  if (isStaff(currentUser)) {
    return userType === ROLES.ADMIN || userType === ROLES.STAFF;
  }

  return false;
};

// ============ PERMISSION MATRICES ============

/**
 * Role-based page access matrix
 * Maps routes to allowed roles
 */
export const ROUTE_PERMISSIONS = {
  '/admin': [ROLES.ADMIN],
  '/admin/dashboard': [ROLES.ADMIN],
  '/admin/customers': [ROLES.ADMIN],
  '/admin/bookings': [ROLES.ADMIN],
  '/admin/zones': [ROLES.ADMIN],
  '/admin/pets': [ROLES.ADMIN],
  '/admin/staff': [ROLES.ADMIN],
  '/admin/payments': [ROLES.ADMIN],
  '/admin/reports': [ROLES.ADMIN],
  '/admin/settings': [ROLES.ADMIN],
  
  '/staff': [ROLES.STAFF],
  '/staff/dashboard': [ROLES.STAFF],
  '/staff/customers': [ROLES.STAFF],
  '/staff/bookings': [ROLES.STAFF],
  '/staff/zones': [ROLES.STAFF],
  '/staff/checkin': [ROLES.STAFF],
  '/staff/payments': [ROLES.STAFF],
  '/staff/status': [ROLES.STAFF],
};

/**
 * Get allowed roles for a route
 * @param {string} route - Route path
 * @returns {string[]} - Array of allowed roles
 */
export const getAllowedRolesForRoute = (route) => {
  return ROUTE_PERMISSIONS[route] || [];
};

/**
 * Check if user can access a route
 * @param {Object} user - Current user
 * @param {string} route - Route path to check
 * @returns {boolean}
 */
export const canAccessRoute = (user, route) => {
  const allowedRoles = getAllowedRolesForRoute(route);
  return hasRole(user, allowedRoles);
};
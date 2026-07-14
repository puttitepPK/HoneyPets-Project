import { useUser } from '../contexts/UserContext';
import * as Permissions from '../utils/permissions';

/**
 * usePermissions Hook
 * 
 * Provides easy access to permission checking functions throughout the app.
 * Usage in components:
 * 
 * const { isAdmin, isStaff, canEditCustomers, canDeleteCustomers } = usePermissions();
 */
export const usePermissions = () => {
  const { user } = useUser();

  return {
    // User info
    user,
    
    // Role checks
    isAdmin: Permissions.isAdmin(user),
    isStaff: Permissions.isStaff(user),
    isCustomer: Permissions.isCustomer(user),
    hasRole: (roles) => Permissions.hasRole(user, roles),

    // Page access
    canAccessAdminDashboard: Permissions.canAccessAdminDashboard(user),
    canAccessStaffDashboard: Permissions.canAccessStaffDashboard(user),
    canAccessManageUsers: Permissions.canAccessManageUsers(user),

    // User management
    canViewAllUserTypes: Permissions.canViewAllUserTypes(user),
    canViewOnlyCustomers: Permissions.canViewOnlyCustomers(user),
    canEditCustomers: Permissions.canEditCustomers(user),
    canAddCustomers: Permissions.canAddCustomers(user),
    canDeleteCustomers: Permissions.canDeleteCustomers(user),
    canViewStaff: Permissions.canViewStaff(user),
    canEditStaff: Permissions.canEditStaff(user),
    canViewAdmins: Permissions.canViewAdmins(user),
    canEditAdmins: Permissions.canEditAdmins(user),

    // Dynamic checks
    canEditUser: (targetUser) => Permissions.canEditUser(user, targetUser),
    canDeleteUser: (targetUser) => Permissions.canDeleteUser(user, targetUser),
    canChangeUserRole: (targetUser, newRole) => Permissions.canChangeUserRole(user, targetUser, newRole),
    canViewUserReadOnly: (userRole) => Permissions.canViewUserReadOnly(user, userRole),

    // Utility
    shouldHideUserList: (userType) => Permissions.shouldHideUserList(user, userType),
    canAccessRoute: (route) => Permissions.canAccessRoute(user, route),
  };
};

export default usePermissions;
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { useUser } from '../../contexts/UserContext';
import usePermissions from '../../hooks/usePermissions';

// Configure axios with backend API URL
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api`
});
import {
  Users,
  UserCheck,
  Shield, 
  Search,
  Trash2,
  Edit,
  Plus,
  AlertCircle,
  CheckCircle,
  Clock,
  Mail,
  Phone,
  Calendar,
  Eye,
  Lock,
} from 'lucide-react';
import './AdminManageusers.css';

// Mock Data for Development
const MOCK_USERS = {
  customers: [
    {
      _id: '1',
      username: 'john_doe',
      displayName: 'John Doe',
      email: 'john@example.com',
      role: 'user',
      isActive: true,
      phone: '0812345678',
      createdAt: new Date('2024-01-15'),
      lastLogin: new Date('2025-01-10'),
      stats: { totalBookings: 5, totalSpent: 15000 },
    },
    {
      _id: '2',
      username: 'jane_smith',
      displayName: 'Jane Smith',
      email: 'jane@example.com',
      role: 'user',
      isActive: true,
      phone: '0887654321',
      createdAt: new Date('2024-02-20'),
      lastLogin: new Date('2025-01-08'),
      stats: { totalBookings: 8, totalSpent: 25000 },
    },
    {
      _id: '3',
      username: 'mike_jones',
      displayName: 'Mike Jones',
      email: 'mike@example.com',
      role: 'user',
      isActive: false,
      phone: '0898765432',
      createdAt: new Date('2024-03-10'),
      lastLogin: new Date('2024-12-20'),
      stats: { totalBookings: 2, totalSpent: 8000 },
    },
  ],
  staff: [
    {
      _id: '10',
      username: 'staff_amy',
      displayName: 'Amy Rodriguez',
      email: 'amy@pethotel.com',
      role: 'staff',
      isActive: true,
      phone: '0811111111',
      createdAt: new Date('2023-06-01'),
      lastLogin: new Date('2025-01-10'),
      staffInfo: { employeeId: 'STF001', position: 'Caretaker', department: 'Operations' },
    },
    {
      _id: '11',
      username: 'staff_bob',
      displayName: 'Bob Thompson',
      email: 'bob@pethotel.com',
      role: 'staff',
      isActive: true,
      phone: '0822222222',
      createdAt: new Date('2023-07-15'),
      lastLogin: new Date('2025-01-09'),
      staffInfo: { employeeId: 'STF002', position: 'Manager', department: 'Operations' },
    },
    {
      _id: '12',
      username: 'staff_carol',
      displayName: 'Carol Wilson',
      email: 'carol@pethotel.com',
      role: 'staff',
      isActive: false,
      phone: '0833333333',
      createdAt: new Date('2023-08-20'),
      lastLogin: new Date('2024-11-15'),
      staffInfo: { employeeId: 'STF003', position: 'Groomer', department: 'Services' },
    },
  ],
  admins: [
    {
      _id: '100',
      username: 'admin_david',
      displayName: 'David Admin',
      email: 'david@admin.com',
      role: 'admin',
      isActive: true,
      phone: '0844444444',
      createdAt: new Date('2023-01-01'),
      lastLogin: new Date('2025-01-10'),
    },
    {
      _id: '101',
      username: 'admin_eve',
      displayName: 'Eve Administrator',
      email: 'eve@admin.com',
      role: 'admin',
      isActive: true,
      phone: '0855555555',
      createdAt: new Date('2023-02-15'),
      lastLogin: new Date('2025-01-09'),
    },
  ],
};

const AdminManageusers = () => {
  const { user } = useUser();
  const location = useLocation();
  const navigate = useNavigate();
  const permissions = usePermissions();
  
  // Determine initial view based on current path
  const getInitialView = () => {
    const path = location.pathname;
    if (path.includes('staff') || permissions.isStaff) {
      return 'customers'; // Staff can only manage customers
    }
    return 'landing'; // Admins see the landing page
  };

  const [view, setView] = useState(getInitialView()); // 'landing', 'customers', 'staff', 'admins'
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [userPets, setUserPets] = useState({});
  
  // ============ PERMISSION CHECKS - PROMPT 2 ============
  // Permission flags based on role and permissions
  const isAdmin = permissions.isAdmin;
  const isStaff = permissions.isStaff;
  
  // User management permissions
  const canManageAllRoles = permissions.canViewAllUserTypes;
  const canManageCustomersOnly = permissions.canViewOnlyCustomers;
  const canDeleteUsers = permissions.canDeleteCustomers;
  const canAddCustomers = permissions.canAddCustomers;
  const canEditCurrentUser = (targetUser) => permissions.canEditUser(targetUser);
  
  // ============ ROLE-BASED ACCESS CONTROL ============
  // Both Admin and Staff can access this component, but with different permissions:
  // 
  // ADMIN:
  //   - Full access to all user types (customers, staff, admins)
  //   - Can add/edit/delete customers
  //   - Can view staff and admins
  //
  // STAFF (LIMITED ACCESS):
  //   - Can only manage customers (cannot access staff/admin management)
  //   - Can view/add/edit customers but CANNOT delete
  //   - Can see staff/admin user lists in read-only mode with lock icons
  // ============================================
  
  // Determine if current view is in read-only mode for staff
  const isReadOnlyMode = isStaff && (view === 'staff' || view === 'admins');
  
  // ========== PERMISSION FLAGS ==========
  // Permission flag: can edit in current view
  // ✅ Admin: Can edit all views (landing, customers, staff, admins)
  // ✅ Staff: Can edit customers view only
  // ❌ Staff: Cannot edit staff/admin views (read-only mode)
  const canEditInCurrentView = !isReadOnlyMode && (
    isAdmin || 
    (isStaff && view === 'customers')
  );
  
  // Permission flag: can delete in current view
  // ✅ Admin: Can delete customers only (not staff/admins for safety)
  // ❌ Staff: Cannot delete anything
  const canDeleteInCurrentView = isAdmin && view === 'customers';
  
  // Permission flag: can add in current view
  // ✅ Admin: Can add to any view (customers, staff, admins)
  // ✅ Staff: Can add customers only
  // ❌ Staff: Cannot add staff/admins
  const canAddInCurrentView = !isReadOnlyMode && (isAdmin || (isStaff && view === 'customers'));
  // ============================================

  // Filters and Search
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'active', 'inactive'
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // Statistics
  const [stats, setStats] = useState({
    totalCustomers: 0,
    totalStaff: 0,
    totalAdmins: 0,
    activeUsers: 0,
  });

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    username: '',
    displayName: '',
    email: '',
    phone: '',
    role: 'user',
    password: '',
    isActive: true,
  });

  // Track original form data for detecting changes (Partial Update feature)
  const [originalFormData, setOriginalFormData] = useState(null);

  // Helper function: Build update payload with only changed fields
  const buildUpdatePayload = (current, original) => {
    const delta = {};
    
    Object.keys(current).forEach(key => {
      if (key === 'password') {
        // Password special handling: only include if provided and not empty
        if (current.password && current.password.trim()) {
          delta.password = current.password;
        }
      } else if (current[key] !== original[key]) {
        // Include only if value changed from original
        delta[key] = current[key];
      }
    });
    
    return delta;
  };

  // Load users based on view
  useEffect(() => {
    if (view !== 'landing') {
      loadUsers();
    }
  }, [view]);

  // Filter users when search or filter changes
  useEffect(() => {
    filterUsers();
    setCurrentPage(1);
  }, [searchTerm, filterStatus, users]);

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      // Call actual API - convert view names to role names
      const roleMap = { 'customers': 'user', 'staff': 'staff', 'admins': 'admin' };
      const role = roleMap[view];
      
      // Guard: Only proceed if role is valid
      if (!role) {
        setUsers([]);
        setLoading(false);
        return;
      }
      
      const token = localStorage.getItem('token');
      const response = await apiClient.get(`/admin/users?role=${role}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setUsers(response.data.data || []);
        updateStats();
      } else {
        setError('Failed to load users');
        setUsers([]);
      }
    } catch (err) {
      console.error('Error loading users from API:', err);
      setError(err.response?.data?.message || 'Failed to load users');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch all stats on component mount
  useEffect(() => {
    const fetchAllStats = async () => {
      try {
        const token = localStorage.getItem('token');
        const [customersRes, staffRes, adminsRes] = await Promise.all([
          apiClient.get('/admin/users?role=user', { headers: { Authorization: `Bearer ${token}` } }),
          apiClient.get('/admin/users?role=staff', { headers: { Authorization: `Bearer ${token}` } }),
          apiClient.get('/admin/users?role=admin', { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        
        const customers = customersRes.data.data || [];
        const staff = staffRes.data.data || [];
        const admins = adminsRes.data.data || [];
        
        setStats({
          totalCustomers: customers.length,
          totalStaff: staff.length,
          totalAdmins: admins.length,
          activeUsers:
            customers.filter((u) => u.isActive).length +
            staff.filter((u) => u.isActive).length +
            admins.filter((u) => u.isActive).length,
        });
      } catch (err) {
        console.error('Error fetching stats:', err);
      }
    };

    fetchAllStats();
  }, []);

  const updateStats = () => {
    // Stats are now fetched on component mount
    // This function is kept for backward compatibility but is no longer needed
  };

  const filterUsers = () => {
    let filtered = users;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (user) =>
          (user.username?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
          (user.displayName?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
          (user.email?.toLowerCase() || '').includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter(
        (user) => (filterStatus === 'active' ? user.isActive : !user.isActive)
      );
    }

    setFilteredUsers(filtered);
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await apiClient.post('/admin/users', formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setUsers([...users, response.data.data]);
        setSuccessMessage('User added successfully!');
        setTimeout(() => setSuccessMessage(''), 3000);
        setShowAddModal(false);
        resetForm();
        updateStats();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add user');
    } finally {
      setLoading(false);
    }
  };

  const handleEditUser = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      
      // ✅ Build payload with ONLY changed fields
      const updateData = buildUpdatePayload(formData, originalFormData);
      
      // Validate that there are actual changes
      if (Object.keys(updateData).length === 0) {
        setError('No changes detected. Please modify at least one field.');
        setLoading(false);
        return;
      }
      
      const response = await apiClient.put(`/admin/users/${selectedUser._id}`, updateData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        const updatedUsers = users.map((u) =>
          u._id === selectedUser._id ? response.data.data : u
        );
        setUsers(updatedUsers);
        setSuccessMessage('User updated successfully!');
        setTimeout(() => setSuccessMessage(''), 3000);
        setShowEditModal(false);
        resetForm();
        updateStats();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    // 🔒 PERMISSION CHECK: Only admins can delete users
    if (!canDeleteInCurrentView) {
      setError('❌ You do not have permission to delete users. Only administrators can delete users.');
      return;
    }

    // Additional safety check: Staff should never reach here
    if (isStaff) {
      setError('❌ Staff members cannot delete users. Contact an administrator.');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await apiClient.delete(`/admin/users/${selectedUser._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        const updatedUsers = users.filter((u) => u._id !== selectedUser._id);
        setUsers(updatedUsers);
        setSuccessMessage('✅ User deleted successfully!');
        setTimeout(() => setSuccessMessage(''), 3000);
        setShowDeleteModal(false);
        updateStats();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (user) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await apiClient.patch(`/admin/users/${user._id}/status`, 
        { isActive: !user.isActive },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        const updatedUsers = users.map((u) =>
          u._id === user._id ? { ...u, isActive: !u.isActive } : u
        );
        setUsers(updatedUsers);
        setSuccessMessage(
          `User ${!user.isActive ? 'enabled' : 'disabled'} successfully!`
        );
        setTimeout(() => setSuccessMessage(''), 3000);
        updateStats();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user status');
    } finally {
      setLoading(false);
    }
  };

  const openEditModal = (user) => {
    const initialData = {
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      phone: user.phone || '',
      role: user.role,
      isActive: user.isActive,
    };
    
    setSelectedUser(user);
    setFormData(initialData);
    // ✅ Store original values for change detection
    setOriginalFormData(initialData);
    setShowEditModal(true);
  };

  const openDeleteModal = (user) => {
    setSelectedUser(user);
    setShowDeleteModal(true);
  };

  const resetForm = () => {
    setFormData({
      username: '',
      displayName: '',
      email: '',
      phone: '',
      role: 'user',
      password: '',
      isActive: true,
    });
    setOriginalFormData(null);  // ✅ Clear original form data
    setSelectedUser(null);
  };

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredUsers.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);

  // Landing Page View (Admin only)
  if (view === 'landing' && isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-800 mb-2">
              👥 User Management
            </h1>
            <p className="text-gray-600 text-lg">
              Manage customers, staff, and administrators
            </p>
          </div>

          {/* Stats Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 mb-12">
            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Total Users</p>
                  <p className="text-3xl font-bold text-gray-800">
                    {stats.totalCustomers +
                      stats.totalStaff +
                      stats.totalAdmins}
                  </p>
                </div>
                <Users className="w-12 h-12 text-blue-500" />
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Active Users</p>
                  <p className="text-3xl font-bold text-green-600">
                    {stats.activeUsers}
                  </p>
                </div>
                <CheckCircle className="w-12 h-12 text-green-500" />
              </div>
            </div>

            {/* Removed: Total Bookings and Revenue cards per request - keeping only Total Users and Active Users */}
          </div>

          {/* Management Cards - PROMPT 1: Show/Hide based on permissions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Customers Card - Always visible for both admin and staff */}
            <div
              onClick={() => setView('customers')}
              className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow cursor-pointer p-8 group"
            >
              <div className="flex items-center justify-between mb-4">
                <Users className="w-12 h-12 text-blue-500 group-hover:scale-110 transition-transform" />
                <span className="text-right">
                  <p className="text-sm text-gray-600">Total</p>
                  <p className="text-2xl font-bold text-gray-800">
                    {stats.totalCustomers}
                  </p>
                </span>
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">
                Customers
              </h2>
              <p className="text-gray-600 mb-4">
                {isStaff ? 'View and edit customer accounts' : 'Manage pet owners and customer accounts'}
              </p>
              <div className="text-blue-600 font-semibold group-hover:translate-x-2 transition-transform">
                View All →
              </div>
            </div>

            {/* Staff Card - Only visible for admins */}
            {isAdmin && (
              <div
                onClick={() => setView('staff')}
                className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow cursor-pointer p-8 group"
              >
                <div className="flex items-center justify-between mb-4">
                  <Shield className="w-12 h-12 text-green-500 group-hover:scale-110 transition-transform" />
                  <span className="text-right">
                    <p className="text-sm text-gray-600">Total</p>
                    <p className="text-2xl font-bold text-gray-800">
                      {stats.totalStaff}
                    </p>
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-gray-800 mb-2">Staff</h2>
                <p className="text-gray-600 mb-4">
                  Manage employee accounts and permissions
                </p>
                <div className="text-green-600 font-semibold group-hover:translate-x-2 transition-transform">
                  View All →
                </div>
              </div>
            )}

            {/* Admins Card - Only visible for admins */}
            {isAdmin && (
              <div
                onClick={() => setView('admins')}
                className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow cursor-pointer p-8 group"
              >
                <div className="flex items-center justify-between mb-4">
                  <Shield className="w-12 h-12 text-purple-500 group-hover:scale-110 transition-transform" />
                  <span className="text-right">
                    <p className="text-sm text-gray-600">Total</p>
                    <p className="text-2xl font-bold text-gray-800">
                      {stats.totalAdmins}
                    </p>
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-gray-800 mb-2">
                  Administrators
                </h2>
                <p className="text-gray-600 mb-4">
                  Manage admin accounts and system permissions
                </p>
                <div className="text-purple-600 font-semibold group-hover:translate-x-2 transition-transform">
                  View All →
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Management View
  return (
    <div className="admin-manage-users-container">
      <div className="admin-manage-users-header">
        <div>
          {isAdmin && (
            <button
              onClick={() => setView('landing')}
              className="back-button"
            >
              ← Back to Dashboard
            </button>
          )}
          <div className="flex items-center gap-3">
            <h1 className="page-title">
              {isStaff && view === 'customers'
                ? '👥 Manage Customers'
                : isStaff && (view === 'staff' || view === 'admins')
                ? `👁️ View ${view === 'staff' ? 'Staff' : 'Administrators'} (Read-only)`
                : view === 'customers'
                ? '👥 Manage Customers'
                : view === 'staff'
                ? '👨‍💼 Manage Staff'
                : '👨‍💻 Manage Administrators'}
            </h1>
            {/* Read-only indicator for staff */}
            {isReadOnlyMode && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-amber-100 text-amber-800 text-sm rounded-full font-medium">
                <Eye size={14} />
                Read-only
              </span>
            )}
          </div>
        </div>
        {/* Add button - PROMPT 2: Only show if user has permission in current view */}
        {canAddInCurrentView && (
          <button
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="btn-add-user"
          >
            <Plus size={18} />
            Add New {view === 'customers' ? 'Customer' : view === 'staff' ? 'Staff Member' : 'Admin'}
          </button>
        )}
      </div>

      {/* Messages */}
      {error && (
        <div className="message-alert error-alert">
          <AlertCircle size={20} />
          <p>{error}</p>
        </div>
      )}
      {successMessage && (
        <div className="message-alert success-alert">
          <CheckCircle size={20} />
          <p>{successMessage}</p>
        </div>
      )}

      {/* Filters and Search */}
      <div className="search-filter-section">
        <div className="search-box">
          <Search size={20} className="search-icon" />
          <input
            type="text"
            placeholder="Search by name, email, or username..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="filter-controls-user">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="filter-select-user"
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          <div className="results-info">
            <span className="results-count">{filteredUsers.length} Results</span>
            <span className="page-info">Page {currentPage} of {totalPages || 1}</span>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading users...</p>
        </div>
      )}

      {/* Users Grid */}
      {!loading && filteredUsers.length > 0 && (
        <>
          <div className="users-grid">
            {currentItems.map((user) => (
              <div key={user._id} className="user-card">
                {/* User Avatar Header */}
                <div className="user-card-avatar">
                  <div className={`avatar ${view === 'staff' ? 'staff-avatar' : view === 'admins' ? 'admin-avatar' : 'customer-avatar'}`}>
                    {view === 'staff' ? <Shield size={28} /> : view === 'admins' ? <Shield size={28} /> : <UserCheck size={28} />}
                  </div>
                  <button
                    onClick={() => handleToggleStatus(user)}
                    className={`status-badge ${user.isActive ? 'active' : 'inactive'}`}
                  >
                    {user.isActive ? (
                      <>
                        <CheckCircle size={14} /> Active
                      </>
                    ) : (
                      <>
                        <Clock size={14} /> Inactive
                      </>
                    )}
                  </button>
                </div>

                {/* User Info */}
                <div className="user-card-content">
                  <h3 className="user-name">{user.displayName}</h3>
                  <p className="user-username">@{user.username}</p>

                  <div className="user-details">
                    <div className="detail-item">
                      <Mail size={14} />
                      <span title={user.email}>{user.email}</span>
                    </div>
                    {user.phone && (
                      <div className="detail-item">
                        <Phone size={14} />
                        <span>{user.phone}</span>
                      </div>
                    )}
                    {user.lastLogin && (
                      <div className="detail-item">
                        <Calendar size={14} />
                        <span>{new Date(user.lastLogin).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>

                  {/* Customer Stats */}
                  {/* {view === 'customers' && user.stats && (
                    <div className="stats-section">
                      <div className="stat-item">
                        <span className="stat-label">Bookings</span>
                        <span className="stat-value">{user.stats.totalBookings || 0}</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">Total Spent</span>
                        <span className="stat-value">฿{(user.stats.totalSpent || 0).toLocaleString()}</span>
                      </div>
                    </div>
                  )} */}

                  {/* Staff Info */}
                  {view === 'staff' && user.staffInfo && (
                    <div className="staff-info-section">
                      <p className="info-line"><strong>Position:</strong> {user.staffInfo.position}</p>
                      <p className="info-line"><strong>Dept:</strong> {user.staffInfo.department}</p>
                    </div>
                  )}

                  {/* Join Date */}
                  <p className="join-date">
                    Joined {new Date(user.createdAt).toLocaleDateString()}
                  </p>
                </div>

                {/* Action Buttons - PROMPT 2: Permission-based rendering */}
                <div className="user-card-actions">
                  {/* Edit button */}
                  {canEditInCurrentView ? (
                    <button
                      onClick={() => openEditModal(user)}
                      className="btn-action btn-edit"
                      title={isReadOnlyMode ? 'Cannot edit in read-only mode' : 'Edit User'}
                    >
                      <Edit size={16} />
                    </button>
                  ) : isReadOnlyMode ? (
                    <button
                      disabled
                      className="btn-action btn-edit opacity-50 cursor-not-allowed"
                      title="Cannot edit staff/admin users"
                    >
                      <Lock size={16} />
                    </button>
                  ) : null}
                  
                  {/* Delete button - ADMIN ONLY */}
                  {canDeleteInCurrentView ? (
                    <button
                      onClick={() => openDeleteModal(user)}
                      className="btn-action btn-delete"
                      title="Delete User (Admin Only)"
                    >
                      <Trash2 size={16} />
                    </button>
                  ) : isStaff ? (
                    // 🔒 Staff cannot delete - show lock icon with explanation
                    <button
                      disabled
                      className="btn-action btn-delete opacity-50 cursor-not-allowed"
                      title="Delete restricted: Only administrators can delete users"
                    >
                      <Lock size={16} />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pagination-container">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="pagination-btn"
              >
                ← Previous
              </button>

              <div className="pagination-info">
                Page {currentPage} of {totalPages}
              </div>

              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="pagination-btn"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {/* Empty State */}
      {!loading && filteredUsers.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">👥</div>
          <p className="empty-text">No users found</p>
          <p className="empty-subtext">
            {searchTerm || filterStatus !== 'all'
              ? 'Try adjusting your search or filters'
              : 'Start by adding a new user'}
          </p>
        </div>
      )}

      {/* Add User Modal */}
      {showAddModal && (
        <UserFormModal
          title="Add New User"
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleAddUser}
          onClose={() => {
            setShowAddModal(false);
            resetForm();
          }}
          loading={loading}
          userRole={view}
          originalFormData={originalFormData}
          isStaff={isStaff}
        />
      )}

      {/* Edit User Modal */}
      {showEditModal && (
        <UserFormModal
          title="Edit User"
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleEditUser}
          onClose={() => {
            setShowEditModal(false);
            resetForm();
          }}
          loading={loading}
          userRole={view}
          isEditing
          currentUser={user}
          selectedUser={selectedUser}
          originalFormData={originalFormData}
          isStaff={isStaff}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <ConfirmationModal
          title="Delete User"
          message={`Are you sure you want to delete ${selectedUser?.displayName}? This action cannot be undone.`}
          onConfirm={handleDeleteUser}
          onCancel={() => setShowDeleteModal(false)}
          loading={loading}
          isDangerous
        />
      )}
    </div>
  );
};

// User Form Modal Component
const UserFormModal = ({
  title,
  formData,
  setFormData,
  onSubmit,
  onClose,
  loading,
  userRole,
  isEditing,
  currentUser,
  selectedUser,
  originalFormData,
  isStaff,
}) => {
  // Check if editing own user
  const isEditingOwnUser = currentUser && selectedUser && currentUser._id === selectedUser._id;

  // CRITICAL FIX: Staff should NOT be able to edit user roles
  // Role dropdown disabled for staff OR when editing own user
  const isRoleFieldDisabled = isStaff || (isEditing && isEditingOwnUser);
  
  // Helper to detect if field has changed (for visual feedback)
  const hasChanged = (fieldName) => {
    if (!isEditing || !originalFormData) return false;
    return formData[fieldName] !== originalFormData[fieldName];
  };
  
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button onClick={onClose} className="modal-close-btn">×</button>
        </div>

        {/* Validation Info Banner */}
        <div style={{ 
          background: isEditing ? '#f0f4ff' : '#f0fff4', 
          padding: '12px 16px', 
          borderLeft: `4px solid ${isEditing ? '#6366f1' : '#10b981'}`,
          marginBottom: '16px',
          fontSize: '0.85em',
          color: '#374151',
          borderRadius: '4px'
        }}>
          {isEditing ? (
            <div>
              <strong>📝 Edit Mode - Partial Update:</strong> Only changed fields will be sent to the server. 
              {originalFormData && Object.keys(formData).filter(k => hasChanged(k)).length > 0 && (
                <div style={{ marginTop: '4px', fontSize: '0.9em' }}>
                  Changed fields: <span style={{ color: '#6366f1', fontWeight: 'bold' }}>
                    {Object.keys(formData).filter(k => hasChanged(k)).join(', ')}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div>
              <strong>✚ Add Mode:</strong> Username, Display Name, Email, and Password are required. 
              Role defaults to Customer.
            </div>
          )}
        </div>

        <form onSubmit={onSubmit} className="modal-body">
          <div className="form-group">
            <label className="form-label">Username</label>
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleChange}
              disabled={isEditing}
              required
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              Display Name 
              {isEditing && hasChanged('displayName') && <span style={{ color: '#6366f1', marginLeft: '8px' }}>●</span>}
            </label>
            <input
              type="text"
              name="displayName"
              value={formData.displayName}
              onChange={handleChange}
              required
              className="form-input"
              style={isEditing && hasChanged('displayName') ? { borderColor: '#6366f1', borderWidth: '2px' } : {}}
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              Email 
              {isEditing && hasChanged('email') && <span style={{ color: '#6366f1', marginLeft: '8px' }}>●</span>}
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              className="form-input"
              style={isEditing && hasChanged('email') ? { borderColor: '#6366f1', borderWidth: '2px' } : {}}
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              Phone 
              {isEditing && hasChanged('phone') && <span style={{ color: '#6366f1', marginLeft: '8px' }}>●</span>}
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="form-input"
              style={isEditing && hasChanged('phone') ? { borderColor: '#6366f1', borderWidth: '2px' } : {}}
            />
          </div>

          {!isEditing && (
            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                className="form-input"
              />
            </div>
          )}

          {isEditing && (
            <div className="form-group">
              <label className="form-label">New Password (Leave empty to keep current)</label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter new password or leave blank"
                className="form-input"
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">
              Role
              {isEditing && hasChanged('role') && <span style={{ color: '#6366f1', marginLeft: '8px' }}>●</span>}
              {isRoleFieldDisabled && (
                <span style={{ marginLeft: '8px', fontSize: '0.85em', color: '#d97706', fontWeight: 'normal' }}>
                  {isStaff ? '(Only administrators can change user roles)' : '(Cannot change your own role)'}
                </span>
              )}
            </label>
            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              disabled={isRoleFieldDisabled}
              className="form-input"
              style={isRoleFieldDisabled ? { opacity: 0.6, cursor: 'not-allowed' } : (isEditing && hasChanged('role') ? { borderColor: '#6366f1', borderWidth: '2px' } : {})}
            >
              <option value="user">Customer</option>
              {!isStaff && <option value="staff">Staff</option>}
              {!isStaff && <option value="admin">Admin</option>}
            </select>
          </div>

          <div className="form-group">
            <label className="form-checkbox">
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive}
                onChange={handleChange}
              />
              <span>
                Active
                {isEditing && hasChanged('isActive') && <span style={{ color: '#6366f1', marginLeft: '8px' }}>●</span>}
              </span>
            </label>
          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn-secondary" style={{ flex: 1 }}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary" style={{ flex: 1 }}>
              {loading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Confirmation Modal Component
const ConfirmationModal = ({
  title,
  message,
  onConfirm,
  onCancel,
  loading,
  isDangerous,
}) => {
  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
        </div>

        <div className="modal-body">
          <p style={{ color: '#4b5563', marginBottom: '1.5rem' }}>{message}</p>

          <div className="modal-footer">
            <button onClick={onCancel} className="btn-secondary" style={{ flex: 1 }}>
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={loading}
              className={isDangerous ? 'btn-danger' : 'btn-primary'}
              style={{ flex: 1 }}
            >
              {loading ? 'Processing...' : isDangerous ? 'Delete' : 'Confirm'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminManageusers;
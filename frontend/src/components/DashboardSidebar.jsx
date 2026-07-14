import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  HomeIcon, 
  CalendarIcon, 
  CurrencyDollarIcon,
  ClipboardListIcon,
  UsersIcon,
  CogIcon,
  ChartBarIcon,
  DocumentTextIcon,
  ShoppingBagIcon,
  BellIcon
} from '@heroicons/react/outline';

const DashboardSidebar = ({ isOpen, onToggle, role }) => {
  // Staff Menu Items
  const staffMenuItems = [
    { name: 'Dashboard', path: '/staff/dashboard', icon: HomeIcon },
    { name: 'รออนุมัติ', path: '/staff/waiting-approval', icon: '⌛' },
    { name: 'จัดการผู้ใช้', path: '/staff/AdminManageusers', icon: UsersIcon },
    { name: 'จัดการสัตว์เลี้ยง', path: '/staff/pets', icon: '🐾' },
    { name: 'โซนสัตว์', path: '/staff/zones', icon: UsersIcon },
    { name: 'การจอง', path: '/staff/bookings', icon: CalendarIcon },
    // { name: 'Walk-In Booking', path: '/staff/bookings/new', icon: '➕' },
    { name: 'Check-In/Out', path: '/staff/checkin', icon: ClipboardListIcon },
    // { name: 'Payments', path: '/staff/payments', icon: CurrencyDollarIcon },
    { name: 'ประวัติลูกค้า', path: '/staff/booking-history', icon: DocumentTextIcon },
    // { name: 'History', path: '/staff/history', icon: DocumentTextIcon },
    { name: 'สถานะสัตว์เลี้ยง', path: '/staff/status', icon: '📋' },
    { name: 'โปรโมชั่น', path: '/admin/โปรโมชั่น', icon: '🚨' },
    { name: 'การแจ้งเตือน', path: '/staff/notifications', icon: BellIcon },
  ];

  // Admin Menu Items
  const adminMenuItems = [
    { name: 'Dashboard', path: '/admin/dashboard', icon: HomeIcon },
    { name: 'รออนุมัติ', path: '/admin/waiting-approval', icon: '⌛' },
    { name: 'จัดการผู้ใช้', path: '/admin/AdminManageusers', icon: UsersIcon },
    { name: 'จัดการสัตว์เลี้ยง', path: '/admin/pets', icon: '🐾' },
    { name: 'โซนสัตว์', path: '/admin/zones', icon: UsersIcon },
    { name: 'การจอง', path: '/admin/bookings', icon: CalendarIcon },
    // { name: 'Walk-In Booking', path: '/admin/bookings/new', icon: '➕' },
    { name: 'Check-In/Out', path: '/admin/checkin', icon: ClipboardListIcon },
    // { name: 'Payments', path: '/admin/payments', icon: CurrencyDollarIcon },
    { name: 'ประวัติลูกค้า', path: '/admin/booking-history', icon: DocumentTextIcon },
    // { name: 'History', path: '/admin/history', icon: DocumentTextIcon },
    { name: 'สถานะสัตว์เลี้ยง', path: '/admin/status', icon: '📋' },
    { name: 'โปรโมชั่น', path: '/admin/โปรโมชั่น', icon: '🚨' },
    { name: 'การแจ้งเตือน', path: '/admin/notifications', icon: BellIcon },
    // { name: 'Settings', path: '/admin/settings', icon: CogIcon },
  ];

  const menuItems = role === 'admin' ? adminMenuItems : staffMenuItems;

  return (
    <aside 
      className={`fixed left-0 top-0 h-screen bg-gradient-to-b from-blue-600 to-blue-800 text-white transition-all duration-300 z-20 flex flex-col ${
        isOpen ? 'w-64' : 'w-20'
      }`}
    >
      {/* Logo */}
      <div className="p-6 border-b border-blue-500 flex-shrink-0">
        {isOpen ? (
          <div>
            <h2 className="text-2xl font-bold">🐾 Pet Hotel</h2>
            <p className="text-xs text-blue-200 mt-1">Management System</p>
          </div>
        ) : (
          <div className="text-3xl text-center">🐾</div>
        )}
      </div>

      {/* Navigation - เพิ่ม overflow-y-auto และ flex-1 เพื่อให้เลื่อนได้ */}
      <nav className="mt-6 px-3 flex-1 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = typeof item.icon === 'string' ? null : item.icon;
          
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end
              className={({ isActive }) =>
                `flex items-center px-4 py-3 mb-2 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-white text-blue-600 shadow-lg'
                    : 'text-blue-100 hover:bg-blue-700 hover:text-white'
                }`
              }
            >
              {Icon ? (
                <Icon className="w-6 h-6 flex-shrink-0" />
              ) : (
                <span className="text-xl flex-shrink-0">{item.icon}</span>
              )}
              {isOpen && (
                <span className="ml-3 font-medium">{item.name}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer - เปลี่ยนจาก absolute เป็น flex-shrink-0 */}
      <div className={`flex-shrink-0 p-4 border-t border-blue-500 ${!isOpen && 'hidden'}`}>
        <p className="text-xs text-blue-200 text-center">
          © 2025 Pet Hotel Management
        </p>
      </div>
    </aside>
  );
};

export default DashboardSidebar;
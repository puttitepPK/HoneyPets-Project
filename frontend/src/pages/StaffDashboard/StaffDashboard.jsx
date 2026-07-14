import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import CancellationRequestsPanel from '../AdminDashboard/CancellationRequestsPanel';

ChartJS.register(ArcElement, Tooltip, Legend);

const StaffDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ 
    todayCheckIns: 0,
    todayCheckOuts: 0,
    activeBookings: 0,
    pendingBookings: 0,
  });
  const [staffData, setStaffData] = useState({
    todayBookings: {
      waitingForCheckIn: 0,
      inProcessing: 0,
      checkedOut: 0,
      list: [],
    },
    payments: {
      today: 0,
      todayCount: 0,
      pending: 0,
    },
    animals: {
      total: 0,
      dogs: 0,
      cats: 0,
    },
  });
  const [recentBookings, setRecentBookings] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

      const [statsResponse, staffDashboardResponse, bookingsResponse] = await Promise.all([
        axios.get(`${baseURL}/api/reports/dashboard`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${baseURL}/api/reports/staff-dashboard`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${baseURL}/api/bookings?limit=5`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
      ]);

      if (statsResponse.data.success) {
        setStats(statsResponse.data.data.bookings);
      }

      if (staffDashboardResponse.data.success) {
        setStaffData(staffDashboardResponse.data.data);
      }

      if (bookingsResponse.data.success) {
        setRecentBookings(bookingsResponse.data.data.bookings || []);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const petTypeData = {
    labels: ['สุนัข 🐕', 'แมว 🐈'],
    datasets: [
      {
        data: [staffData.animals.dogs, staffData.animals.cats],
        backgroundColor: ['#3B82F6', '#F59E0B'],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-6 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold mb-2">Welcome Back! 👋</h2>
            <p className="text-blue-100">Here's what's happening today</p>
          </div>
          <Link to="/" className="bg-white hover:bg-gray-100 text-blue-600 font-semibold py-2 px-4 rounded-lg transition-colors">
            ← Home
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <StatCard
          title="สัตว์ในร้านทั้งหมด"
          value={staffData.animals.total}
          icon="🏨"
          color="bg-blue-500"
          link="#"
        />
        <StatCard
          title="รอเช็คอิน (วันนี้)"
          value={staffData.todayBookings.waitingForCheckIn}
          icon="📥"
          color="bg-green-500"
          link="/staff/checkin"
        />
        <StatCard
          title="กำลังดูแล"
          value={staffData.animals.total}
          icon="🔄"
          color="bg-purple-500"
          link="#"
        />
        <StatCard
          title="เช็คเอาท์แล้ว (วันนี้)"
          value={staffData.todayBookings.checkedOut}
          icon="📤"
          color="bg-orange-500"
          link="#"
        />
        <StatCard
          title="รอชำระเงิน"
          value={staffData.payments.pending}
          icon="💰"
          color="bg-yellow-500"
          link="#"
        />
      </div>

      {/* Animals in Care & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Animals Pie Chart */}
        <div className="bg-white rounded-xl shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-6">สัตว์ในร้านขณะนี้</h3>
          <div className="h-48 flex items-center justify-center">
            <Doughnut
              data={petTypeData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'bottom',
                  },
                },
              }}
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-gray-600">สุนัข</p>
              <p className="text-2xl font-bold text-blue-600">{staffData.animals.dogs}</p>
            </div>
            <div className="text-center p-3 bg-orange-50 rounded-lg">
              <p className="text-sm text-gray-600">แมว</p>
              <p className="text-2xl font-bold text-orange-600">{staffData.animals.cats}</p>
            </div>
          </div>
        </div>

        {/* Today's Payments */}
        <div className="bg-white rounded-xl shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-6">💰 การชำระเงินวันนี้</h3>
          <div className="space-y-4">
            <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded-lg">
              <p className="text-sm text-gray-600">ชำระแล้ววันนี้</p>
              <p className="text-3xl font-bold text-green-600">
                ฿{staffData.payments.today.toLocaleString()}
              </p>
              <p className="text-sm text-gray-500 mt-1">{staffData.payments.todayCount} รายการ</p>
              {staffData.payments.breakdown && (
                <div className="mt-3 pt-3 border-t border-green-200 space-y-1">
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>💳 ค่าจอง:</span>
                    <span className="font-semibold">฿{(staffData.payments.breakdown.basePayments || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs text-purple-600">
                    <span>💎 ค่าบริการพิเศษ:</span>
                    <span className="font-semibold">฿{(staffData.payments.breakdown.additionalCharges || 0).toLocaleString()}</span>
                  </div>
                </div>
              )}
            </div>
            <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded-lg">
              <p className="text-sm text-gray-600">รอชำระเงิน</p>
              <p className="text-3xl font-bold text-yellow-600">{staffData.payments.pending}</p>
              <p className="text-sm text-gray-500 mt-1">รายการ</p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl shadow-md p-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-800">🚀 ทางลัด</h3>
          <div className="grid grid-cols-2 gap-3">
            <QuickActionButton
              label="Manage Customers"
              icon="👥"
              color="bg-indigo-500"
              link="/staff/AdminManageusers"
            />
            <QuickActionButton
              label="Check-In"
              icon="📥"
              color="bg-green-500"
              link="/staff/checkin"
            />
            <QuickActionButton
              label="Check-Out"
              icon="📤"
              color="bg-orange-500"
              link="/staff/checkin"
            />
            <QuickActionButton
              label="อัพเดทสถานะวัคซีน"
              icon="💉"
              color="bg-purple-500"
              link="/staff/pets"
            />
            {/* <QuickActionButton
              label="พิมพ์ใบเสร็จ"
              icon="🖨️"
              color="bg-blue-500"
              link="/payments"
            /> */}
          </div>
        </div>
      </div>

      {/* Today's Bookings Breakdown */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-800">📅 การจองวันนี้</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-yellow-50 border-l-4 border-yellow-500 p-6 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">รอเช็คอิน</p>
                <p className="text-4xl font-bold text-yellow-600">{staffData.todayBookings.waitingForCheckIn}</p>
              </div>
              <span className="text-4xl">📥</span>
            </div>
          </div>
          
          <div className="bg-blue-50 border-l-4 border-blue-500 p-6 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">กำลังดูแล</p>
                <p className="text-4xl font-bold text-blue-600">{staffData.todayBookings.inProcessing}</p>
              </div>
              <span className="text-4xl">🔄</span>
            </div>
          </div>
          
          <div className="bg-green-50 border-l-4 border-green-500 p-6 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">เช็คเอาท์แล้ว</p>
                <p className="text-4xl font-bold text-green-600">{staffData.todayBookings.checkedOut}</p>
              </div>
              <span className="text-4xl">✅</span>
            </div>
          </div>
        </div>

        {recentBookings && recentBookings.length > 0 && (
          <div className="mt-6">
            <h4 className="text-md font-semibold text-gray-700 mb-3">รายการวันนี้</h4>
            <div className="space-y-2">
              {recentBookings.slice(0, 5).map((booking) => (
                <div key={booking._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                  <div className="flex-1">
                    <p className="font-semibold text-gray-800">{booking.customer?.displayName || booking.customer?.username}</p>
                    <p className="text-sm text-gray-600">{booking.pet?.name} ({booking.pet?.type === 'dog' ? '🐕 สุนัข' : '🐈 แมว'})</p>
                  </div>
                  <StatusBadge status={booking.status} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Cancellation Requests Panel */}
      {/* <CancellationRequestsPanel /> */}

      {/* Recent Bookings */}
      {/* <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800">📋 การจองล่าสุด</h3>
          <Link 
            to="/staff/bookings" 
            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            ดูทั้งหมด →
          </Link>
        </div>
        
        {recentBookings.length === 0 ? (
          <p className="text-gray-500 text-center py-8">ไม่มีการจองล่าสุด</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ลูกค้า
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    สัตว์เลี้ยง
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    วันที่เช็คอิน
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    สถานะ
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    จัดการ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {recentBookings.map((booking) => (
                  <tr key={booking._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {booking.customer?.displayName || booking.customer?.username}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      {booking.pet?.name}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">
                      {new Date(booking.checkInDate).toLocaleDateString('th-TH')}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={booking.status} />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/bookings/${booking._id}`}
                        className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                      >
                        ดูรายละเอียด
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div> */}
    </div>
  );
};

// Stat Card Component
const StatCard = ({ title, value, icon, color, link }) => (
  <Link to={link} className="block">
    <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow cursor-pointer">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className="text-3xl font-bold text-gray-800">{value}</p>
        </div>
        <div className={`w-16 h-16 ${color} rounded-full flex items-center justify-center text-3xl shadow-lg`}>
          {icon}
        </div>
      </div>
    </div>
  </Link>
);

// Quick Action Button Component
const QuickActionButton = ({ label, icon, color, link }) => (
  <Link to={link}>
    <button className={`w-full ${color} hover:opacity-90 text-white rounded-lg p-4 transition-all transform hover:scale-105 shadow-md`}>
      <div className="text-3xl mb-2">{icon}</div>
      <div className="text-sm font-medium">{label}</div>
    </button>
  </Link>
);

// Status Badge Component
const StatusBadge = ({ status }) => {
  const statusConfig = {
    pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'รอดำเนินการ' },
    confirmed: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'ยืนยันแล้ว' },
    'checked-in': { bg: 'bg-green-100', text: 'text-green-800', label: 'เช็คอินแล้ว' },
    'checked-out': { bg: 'bg-gray-100', text: 'text-gray-800', label: 'เช็คเอาท์แล้ว' },
    cancelled: { bg: 'bg-red-100', text: 'text-red-800', label: 'ยกเลิก' },
  };

  const config = statusConfig[status] || statusConfig.pending;

  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
      {config.label}
    </span>
  );
};

// Schedule Card Component
const ScheduleCard = ({ title, count, icon, color }) => (
  <div className="bg-white rounded-xl shadow-md p-6">
    <div className="flex items-center space-x-3 mb-4">
      <span className="text-3xl">{icon}</span>
      <h3 className="text-lg font-semibold text-gray-800">{title}</h3>
    </div>
    <p className={`text-4xl font-bold ${color}`}>{count}</p>
    <p className="text-sm text-gray-500 mt-2">Scheduled for today</p>
  </div>
);

export default StaffDashboard;
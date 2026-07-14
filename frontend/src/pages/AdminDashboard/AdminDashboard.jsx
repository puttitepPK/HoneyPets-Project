import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement, 
  BarElement,
  Title,
  Tooltip,
  Legend, 
  ArcElement,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import CancellationRequestsPanel from './CancellationRequestsPanel';

ChartJS.register(
  CategoryScale,
  LinearScale, 
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

// Mock Data สำหรับ Development
const MOCK_DATA = {
  dashboardData: {
    pets: {
      total: 134,
      pending: 8,
      approved: 98,
      rejected: 5,
      dogs: 78,
      cats: 56,
    },
    users: {
      total: 87,
      newThisMonth: 12,
    },
    revenue: {
      thisMonth: 156750,
      transactions: 28,
    },
    bookings: {
      total: 245,
      latest: [],
    },
    animals: {
      total: 24,
      dogs: 14,
      cats: 10,
    },
  },
  revenueData: {
    breakdown: [
      { _id: 'Day 1', total: 5500, count: 3 },
      { _id: 'Day 5', total: 12000, count: 7 },
      { _id: 'Day 10', total: 18500, count: 9 },
      { _id: 'Day 15', total: 22000, count: 11 },
      { _id: 'Day 20', total: 28750, count: 15 },
    ],
  },
};

const AdminDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [useMockData, setUseMockData] = useState(false);
  const [dashboardData, setDashboardData] = useState({
    pets: {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      dogs: 0,
      cats: 0,
    },
    users: {
      total: 0,
      newThisMonth: 0,
    },
    revenue: {
      thisMonth: 0,
      transactions: 0,
    },
    bookings: {
      total: 0,
      latest: [],
    },
    animals: {
      total: 0,
      dogs: 0,
      cats: 0,
    },
  });
  const [revenueData, setRevenueData] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

      const [petsResponse, usersResponse, adminDashboardResponse] = await Promise.all([
        axios.get(`${baseURL}/api/pets/stats`, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        }),
        axios.get(`${baseURL}/api/protect/users/stats`, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        }),
        axios.get(`${baseURL}/api/reports/admin-dashboard`, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        }),
      ]);

      if (petsResponse.data.success && usersResponse.data.success && adminDashboardResponse.data.success) {
        const adminData = adminDashboardResponse.data.data;
        
        setDashboardData({
          pets: petsResponse.data.data,
          users: usersResponse.data.data,
          revenue: {
            thisMonth: adminData.revenue.thisMonth,
            transactions: adminData.revenue.transactions,
          },
          bookings: adminData.bookings,
          animals: adminData.animals,
        });

        const dailyRevenueData = adminData.revenue.dailyBreakdown.map(day => ({
          _id: `วันที่ ${day._id ?? day.day ?? 'N/A'}`,
          total: day.total,
          count: day.count,
        }));

        setRevenueData({ breakdown: dailyRevenueData });
        setUseMockData(false);
      }

      setLoading(false);
    } catch (error) {
      console.warn('Backend not available, using mock data:', error.message);
      setUseMockData(true);
      setDashboardData(MOCK_DATA.dashboardData);
      setRevenueData(MOCK_DATA.revenueData);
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

  // Pet Type Chart Data (แมว/สุนัข ในร้าน)
  const petTypeData = {
    labels: ['สุนัข 🐕', 'แมว 🐈'],
    datasets: [
      {
        data: [dashboardData.animals.dogs, dashboardData.animals.cats],
        backgroundColor: ['#3B82F6', '#F59E0B'],
        borderWidth: 0,
      },
    ],
  };

  const revenueChartData = revenueData?.breakdown
    ? {
        labels: revenueData.breakdown.map((item) => item._id),
        datasets: [
          {
            label: 'Revenue (฿)',
            data: revenueData.breakdown.map((item) => item.total),
            backgroundColor: '#3B82F6',
            borderColor: '#2563EB',
            borderWidth: 1,
          },
        ],
      }
    : null;

  return (
    <div className="space-y-6">
      {/* Mock Data Warning */}
      {useMockData && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-lg">
          <div className="flex">
            <div className="flex-shrink-0">
              <span className="text-2xl">⚠️</span>
            </div>
            <div className="ml-3">
              <p className="text-sm text-yellow-700">
                <strong>Development Mode:</strong> กำลังใช้ข้อมูลตัวอย่าง (Mock Data) เนื่องจากเชื่อมต่อ Backend ไม่ได้
              </p>
              <p className="text-xs text-yellow-600 mt-1">
                กรุณาเปิด Backend server ที่ <code>http://localhost:5000</code> เพื่อใช้ข้อมูลจริง
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl p-6 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold mb-2">🏠 Homey Pets Admin Dashboard</h2>
            <p className="text-blue-100">ระบบจัดการสัตว์เลี้ยงและผู้ใช้งาน</p>
          </div>
          <Link to="/" className="bg-white hover:bg-gray-100 text-purple-600 font-semibold py-2 px-4 rounded-lg transition-colors">
            ← กลับหน้าหลัก
          </Link>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6">
        <StatsCard
          title="รายได้เดือนนี้"
          value={`฿${dashboardData.revenue.thisMonth.toLocaleString()}`}
          icon="💰"
          color="bg-green-500"
          link="/admin/reports"
        />
        <StatsCard
          title="สัตว์ในร้านขณะนี้"
          value={dashboardData.animals.total}
          icon="🏨"
          color="bg-blue-500"
          link="/admin/bookings?status=checked-in"
        />
        <StatsCard
          title="การจองทั้งหมด"
          value={dashboardData.bookings.total}
          icon="📅"
          color="bg-purple-500"
          link="/admin/bookings"
        />
        <StatsCard
          title="ลูกค้าในระบบ"
          value={dashboardData.users.total}
          icon="👥"
          color="bg-orange-500"
          link="/admin/customers"
        />
        <StatsCard
          title="คำขอเพิ่มสัตว์เลี้ยง"
          value={dashboardData.pets.pending}
          icon="⏳"
          color="bg-yellow-500"
          link="/admin/waiting-approval"
          badge="รออนุมัติ"
        />
        <StatsCard
          title="โซนที่พร้อม"
          value="3"
          icon="🏢"
          color="bg-indigo-500"
          link="/admin/zones"
        />
      </div>

      {/* Latest Bookings & Approval Status Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-800">📅 การจองล่าสุด</h3>
            <Link to="/admin/bookings" className="text-sm text-blue-600 hover:text-blue-700 font-medium">
              ดูทั้งหมด →
            </Link>
          </div>

          {dashboardData.bookings.latest && dashboardData.bookings.latest.length > 0 ? (
            <div className="space-y-3">
              {dashboardData.bookings.latest.map((booking) => (
                <div key={booking._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                  <div className="flex-1">
                    <p className="font-semibold text-gray-800">{booking.customer?.displayName || booking.customer?.username}</p>
                    <p className="text-sm text-gray-600">{booking.pet?.name} ({booking.pet?.type === 'dog' ? '🐕 สุนัข' : '🐈 แมว'})</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">
                      {new Date(booking.checkInDate).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">ไม่มีการจองล่าสุด</p>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-800">📋 สถานะการอนุมัติสัตว์เลี้ยง</h3>
            <Link to="/admin/waiting-approval" className="text-sm text-blue-600 hover:text-blue-700 font-medium">
              ดูทั้งหมด →
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded-lg">
              <p className="text-sm text-gray-600">รออนุมัติ</p>
              <p className="text-3xl font-bold text-yellow-600">{dashboardData.pets.pending}</p>
            </div>
            <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded-lg">
              <p className="text-sm text-gray-600">อนุมัติแล้ว</p>
              <p className="text-3xl font-bold text-green-600">{dashboardData.pets.approved}</p>
            </div>
            <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg">
              <p className="text-sm text-gray-600">ปฏิเสธ</p>
              <p className="text-3xl font-bold text-red-600">{dashboardData.pets.rejected}</p>
            </div>
          </div>

          {dashboardData.pets.pending > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <span className="text-2xl">⚠️</span>
                  <div>
                    <p className="font-semibold text-gray-800">มีคำขอเพิ่มสัตว์เลี้ยงรอการอนุมัติ</p>
                    <p className="text-sm text-gray-600">คุณมี {dashboardData.pets.pending} คำขอที่ต้องตรวจสอบ</p>
                  </div>
                </div>
                <Link 
                  to="/admin/waiting-approval"
                  className="bg-yellow-500 hover:bg-yellow-600 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  ตรวจสอบ →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Animals in Store Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-800">🏨 สัตว์เลี้ยงที่ฝากอยู่ในร้าน</h3>
          </div>
          
          <div className="text-center py-8">
            <p className="text-6xl font-bold text-blue-600">{dashboardData.animals.total}</p>
            <p className="text-gray-600 mt-2">ตัว</p>
            <div className="mt-6 grid grid-cols-2 gap-4 max-w-md mx-auto">
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-2xl font-bold text-blue-600">{dashboardData.animals.dogs}</p>
                <p className="text-sm text-gray-600">🐕 สุนัข</p>
              </div>
              <div className="bg-orange-50 p-4 rounded-lg">
                <p className="text-2xl font-bold text-orange-600">{dashboardData.animals.cats}</p>
                <p className="text-sm text-gray-600">🐈 แมว</p>
              </div>
            </div>
          </div>
        </div>

        {/* Pet Type Chart */}
        <div className="bg-white rounded-xl shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-6">สัตว์ในร้านขณะนี้</h3>
          <div className="h-64 flex items-center justify-center">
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
              <p className="text-2xl font-bold text-blue-600">{dashboardData.animals.dogs}</p>
            </div>
            <div className="text-center p-3 bg-orange-50 rounded-lg">
              <p className="text-sm text-gray-600">แมว</p>
              <p className="text-2xl font-bold text-orange-600">{dashboardData.animals.cats}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Revenue Section (ไม่แก้ไข) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-3 bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-800">💰 รายได้ต่อเดือน</h3>
            {/* <Link to="/admin/reports" className="text-sm text-blue-600 hover:text-blue-700 font-medium">
              View Full Report →
            </Link> */}
          </div>
          <div className="flex items-center space-x-8 mb-6">
            <div>
              <p className="text-sm text-gray-600">เดือนนี้</p>
              <p className="text-3xl font-bold text-green-600">
                ฿{dashboardData.revenue.thisMonth.toLocaleString()}
              </p>
              {dashboardData.revenue.breakdown && (
                <div className="mt-2 space-y-1">
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <span>💳 ค่าจอง:</span>
                    <span className="font-semibold">฿{(dashboardData.revenue.breakdown.basePayments || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-purple-600">
                    <span>💎 ค่าบริการพิเศษ:</span>
                    <span className="font-semibold">฿{(dashboardData.revenue.breakdown.additionalCharges || 0).toLocaleString()}</span>
                  </div>
                </div>
              )}
            </div>
            <div>
              <p className="text-sm text-gray-600">การจองทั้งหมด</p>
              <p className="text-3xl font-bold text-blue-600">{dashboardData.revenue.transactions}</p>
            </div>
          </div>
          {revenueChartData && (
            <div className="h-64">
              <Bar
                data={revenueChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                  },
                  scales: {
                    y: {
                      beginAtZero: true,
                      ticks: {
                        callback: (value) => '฿' + value.toLocaleString(),
                      },
                    },
                  },
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Cancellation Requests Panel */}
      {/* <CancellationRequestsPanel /> */}

      {/* Quick Actions */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h3 className="text-lg font-semibold mb-4 text-gray-800">🚀 เมนูด่วน</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <AdminActionButton 
            label="อนุมัติสัตว์เลี้ยง" 
            icon="✅" 
            color="bg-yellow-500" 
            link="/admin/waiting-approval"
            badge={dashboardData.pets.pending}
          />
          <AdminActionButton label="จัดการสัตว์เลี้ยง" icon="🐾" color="bg-blue-500" link="/admin/pets" />
          <AdminActionButton label="ผู้ใช้งาน" icon="👥" color="bg-purple-500" link="/admin/customers" />
          <AdminActionButton label="การจอง" icon="📅" color="bg-green-500" link="/admin/bookings" />
          <AdminActionButton label="Check-in/Out " icon="📝" color="bg-orange-500" link="/admin/checkin" />
          <AdminActionButton label="ประวัติลูกค้า" icon="🕓" color="bg-gray-500" link="/admin/booking-history" />
        </div>
      </div>

      {/* System Health */} 
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SystemHealthCard
          title="System Status"
          status={useMockData ? "Development Mode" : "Operational"}
          color={useMockData ? "text-yellow-600" : "text-green-600"}
          icon={useMockData ? "⚠️" : "✅"}
        />
        <SystemHealthCard
          title="Database"
          status={useMockData ? "Mock Data" : "Connected"}
          color={useMockData ? "text-yellow-600" : "text-blue-600"}
          icon={useMockData ? "⚠️" : "💾"}
        />
        <SystemHealthCard
          title="API Status"
          status={useMockData ? "Offline" : "Active"}
          color={useMockData ? "text-red-600" : "text-purple-600"}
          icon={useMockData ? "❌" : "🔌"}
        />
      </div>
    </div>
  );
};

// Stats Card Component
const StatsCard = ({ title, value, icon, color, link, badge }) => (
  <Link to={link}>
    <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-xl transition-all cursor-pointer transform hover:scale-105">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className="text-3xl font-bold text-gray-800">{value}</p>
          {badge && (
            <span className="inline-block mt-2 text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full">
              {badge}
            </span>
          )}
        </div>
        <div
          className={`w-16 h-16 ${color} rounded-full flex items-center justify-center text-3xl shadow-lg`}
        >
          {icon}
        </div>
      </div>
    </div>
  </Link>
);

// Admin Action Button
const AdminActionButton = ({ label, icon, color, link, badge }) => (
  <Link to={link}>
    <button
      className={`w-full ${color} hover:opacity-90 text-white rounded-lg p-3 transition-all transform hover:scale-105 shadow-md relative`}
    >
      {badge > 0 && (
        <span className="absolute top-1 right-1 bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
          {badge}
        </span>
      )}
      <div className="text-2xl mb-1">{icon}</div>
      <div className="text-xs font-medium">{label}</div>
    </button>
  </Link>
);

// System Health Card
const SystemHealthCard = ({ title, status, color, icon }) => (
  <div className="bg-white rounded-lg shadow-md p-4">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-gray-600">{title}</p>
        <p className={`text-lg font-semibold ${color}`}>{status}</p>
      </div>
      <span className="text-3xl">{icon}</span>
    </div>
  </div>
);

export default AdminDashboard;
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useUser } from '../../contexts/UserContext';
import BookingDetailsModal from '../../components/BookingDetailsModal';
import '../../components/ModalDetails.css';

// ติดตั้ง npm i date-fns เพิ่มเพื่อใช้หน้าต่างรายละอียด booking

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const getRefundBaseAmount = (booking) => {
  if (!booking) {
    return 0; 
  }
  if (typeof booking.finalPrice === 'number' && !Number.isNaN(booking.finalPrice)) {
    return booking.finalPrice;
  }
  if (
    booking.payment &&
    typeof booking.payment === 'object' &&
    typeof booking.payment.amount === 'number' &&
    !Number.isNaN(booking.payment.amount)
  ) {
    return booking.payment.amount;
  }
  if (typeof booking.totalPrice === 'number' && !Number.isNaN(booking.totalPrice)) {
    return booking.totalPrice;
  }
  return 0;
};

const BookingsManagement = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const [allBookings, setAllBookings] = useState([]);
  const [zones, setZones] = useState([]);
  const [stats, setStats] = useState(null); 
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({
    status: searchParams.get('status') || 'all',
    channel: 'all',
    search: '',
  });
  // หน้าต่างสำหรับแสดงรายละเอียดการจอง
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // rejection modal state
  const [rejectionBooking, setRejectionBooking] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  // cancellation approval state
  const [cancellationLoading, setCancellationLoading] = useState({});
  const [expandedCancellation, setExpandedCancellation] = useState(null);
  const [cancellationModal, setCancellationModal] = useState(null);
  const [rejectionModalReason, setRejectionModalReason] = useState('');

  useEffect(() => {
    fetchBookings();
    fetchZones();
  }, [filter.status]);

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const baseURL = API_BASE_URL;

      let queryParams = '';
      if (filter.status !== 'all') queryParams += `status=${filter.status}&`;
      if (filter.channel !== 'all') queryParams += `channel=${filter.channel}&`;

      const response = await axios.get(
        `${baseURL}/api/bookings?${queryParams}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setAllBookings(response.data.data.bookings || []);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching bookings:', error);
      setLoading(false);
    }
  };

  // Filter bookings based on search input (client-side)
  const filteredBookings = allBookings.filter((booking) => {
    const searchLower = filter.search.toLowerCase();
    const customerName = (booking.customer?.displayName || booking.customer?.username || '').toLowerCase();
    const petName = (booking.pet?.name || '').toLowerCase();
    const bookingId = booking._id.toLowerCase();
    
    return (
      customerName.includes(searchLower) || 
      petName.includes(searchLower) || 
      bookingId.includes(searchLower)
    );
  });

  const fetchZones = async () => {
    try {
      const token = localStorage.getItem('token');
      const baseURL = API_BASE_URL;

      const [zonesRes, statsRes] = await Promise.all([
        axios.get(`${baseURL}/api/zones`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${baseURL}/api/zones/stats`, { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (zonesRes.data.success) {
        setZones(zonesRes.data.data.zones || []);
      }
      if (statsRes.data.success) {
        setStats(statsRes.data.data);
      }
    } catch (error) {
      console.error('Error fetching zones:', error);
    }
  };

  const handleStatusChange = async (bookingId, newStatus) => {
    try {
      const token = localStorage.getItem('token');
      const baseURL = API_BASE_URL;

      const response = await axios.put(
        `${baseURL}/api/bookings/${bookingId}/status`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        fetchBookings();
        alert('Status updated successfully!');
      }
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status');
    }
  };

  // 🆕 Handle rejection with reason
  const handleRejectBooking = async () => {
    if (!rejectionReason.trim()) {
      alert('⚠️ โปรดระบุเหตุผลในการปฏิเสธ');
      return;
    }

    try {
      setIsRejecting(true);
      const token = localStorage.getItem('token');
      const baseURL = API_BASE_URL;

      const response = await axios.put(
        `${baseURL}/api/bookings/${rejectionBooking._id}/reject`,
        { reason: rejectionReason.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        alert('✅ ปฏิเสธการจองสำเร็จและออก refund เต็มจำนวน');
        setRejectionBooking(null);
        setRejectionReason('');
        fetchBookings();
      } else {
        alert('❌ ' + response.data.message);
      }
    } catch (error) {
      console.error('Error rejecting booking:', error);
      alert('❌ ' + (error.response?.data?.message || 'Failed to reject booking'));
    } finally {
      setIsRejecting(false);
    }
  };

  const calculateRefund = (booking) => {
    if (!booking) {
      return {
        percentage: 0,
        amount: 0,
        daysRemaining: 0,
        baseAmount: 0
      };
    }
    const now = new Date();
    const checkIn = new Date(booking.checkInDate);
    const millisecondsPerDay = 1000 * 60 * 60 * 24;
    const daysRemaining = Math.ceil((checkIn - now) / millisecondsPerDay);

    let refundPercentage = 0;
    if (daysRemaining >= 10) {
      refundPercentage = 100;
    } else if (daysRemaining >= 4) {
      refundPercentage = 50;
    }

    const baseAmount = getRefundBaseAmount(booking);
    return {
      percentage: refundPercentage,
      amount: Math.round((baseAmount * refundPercentage) / 100),
      daysRemaining,
      baseAmount
    };
  };

  const handleApproveCancellation = async (bookingId) => {
    try {
      setCancellationLoading({ ...cancellationLoading, [bookingId]: 'approving' });
      const token = localStorage.getItem('token');
      const baseURL = API_BASE_URL;

      const response = await axios.put(
        `${baseURL}/api/bookings/${bookingId}/approve-cancellation`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        alert('✅ อนุมัติการยกเลิกการจองสำเร็จ');
        fetchBookings();
      } else {
        alert('❌ ' + response.data.message);
      }
    } catch (error) {
      console.error('Error approving cancellation:', error);
      alert('❌ ' + (error.response?.data?.message || 'Failed to approve cancellation'));
    } finally {
      setCancellationLoading({ ...cancellationLoading, [bookingId]: null });
    }
  };

  const handleRejectCancellation = async (bookingId, reason) => {
    if (!reason.trim()) {
      alert('⚠️ โปรดระบุเหตุผลในการปฏิเสธ');
      return;
    }

    try {
      setCancellationLoading({ ...cancellationLoading, [bookingId]: 'rejecting' });
      const token = localStorage.getItem('token');
      const baseURL = API_BASE_URL;

      const response = await axios.put(
        `${baseURL}/api/bookings/${bookingId}/reject-cancellation`,
        { reason },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        alert('✅ ปฏิเสธคำขอยกเลิกการจองสำเร็จ');
        fetchBookings();
      } else {
        alert('❌ ' + response.data.message);
      }
    } catch (error) {
      console.error('Error rejecting cancellation:', error);
      alert('❌ ' + (error.response?.data?.message || 'Failed to reject cancellation'));
    } finally {
      setCancellationLoading({ ...cancellationLoading, [bookingId]: null });
    }
  };

  // ฟังก์ชันเพื่อเปิดหน้าต่างรายละเอียดการจอง
  const handleViewBooking = (booking) => {
    setSelectedBooking(booking);
    setIsModalOpen(true);
  };

  const getStatusColor = (status, paymentStatus) => {
    const key = `${status}-${paymentStatus}`;

    const statusColors = {
      'pending-pending': 'bg-orange-100 text-orange-800',
      'pending-paid': 'bg-orange-100 text-orange-800',
      'confirmed-paid': 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
    };

    if (statusColors[key]) {
      return statusColors[key];
    }

    const fallbackColors = {
      pending: 'bg-orange-100 text-orange-800',
      confirmed: 'bg-green-100 text-green-800',
      'checked-in': 'bg-green-100 text-green-800',
      'checked-out': 'bg-gray-100 text-gray-800',
      cancelled: 'bg-red-100 text-red-800',
      rejected: 'bg-red-100 text-red-800',
    };

    return fallbackColors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Bookings Management</h2>
          <p className="text-gray-600 mt-1">Manage all pet boarding reservations</p>
        </div>
        {/* <button
          onClick={() => navigate(user.role === 'admin' ? '/admin/bookings/new' : '/staff/bookings/new')}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
        >
          ➕ New Booking
        </button> */}
      </div>

      {/* Zone Occupancy */}
      {zones.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {zones.map((zone) => {
            const occupancyRate = Math.round((zone.occupied / zone.capacity) * 100);
            return (
              <div key={zone._id} className="bg-white rounded-xl shadow-md p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-gray-800">{zone.zoneName}</h3>
                  <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                    occupancyRate >= 90 ? 'bg-red-100 text-red-800' :
                    occupancyRate >= 70 ? 'bg-yellow-100 text-yellow-800' :
                    'bg-green-100 text-green-800'
                  }`}>
                    {occupancyRate}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                  <div
                    className={`h-2 rounded-full ${
                      occupancyRate >= 90 ? 'bg-red-500' :
                      occupancyRate >= 70 ? 'bg-yellow-500' :
                      'bg-green-500'
                    }`}
                    style={{ width: `${occupancyRate}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>{zone.occupied}/{zone.capacity} occupied</span>
                  <span>{zone.capacity - zone.occupied} vacant</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Stats Summary */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-blue-50 rounded-xl p-4 border-l-4 border-blue-500">
            <p className="text-sm text-gray-600">โซนทั้งหมด</p>
            <p className="text-3xl font-bold text-blue-600">{stats.totalZones}</p>
          </div>
          <div className="bg-purple-50 rounded-xl p-4 border-l-4 border-purple-500">
            <p className="text-sm text-gray-600">ความจุรวม</p>
            <p className="text-3xl font-bold text-purple-600">{stats.totalCapacity}</p>
          </div>
          <div className="bg-orange-50 rounded-xl p-4 border-l-4 border-orange-500">
            <p className="text-sm text-gray-600">จำนวนสัตว์เลี้ยงที่ฝากตอนนี้</p>
            <p className="text-3xl font-bold text-orange-600">{stats.totalOccupied}</p>
          </div>
          <div className="bg-green-50 rounded-xl p-4 border-l-4 border-green-500">
            <p className="text-sm text-gray-600">โซนที่ว่าง</p>
            <p className="text-3xl font-bold text-green-600">{stats.availableSlots}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">สถานะ</label>
            <select
              value={filter.status}
              onChange={(e) => setFilter({ ...filter, status: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">สถานะทั้งหมด</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="checked-in">Checked-In</option>
              <option value="checked-out">Checked-Out</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Channel</label>
            <select
              value={filter.channel}
              onChange={(e) => setFilter({ ...filter, channel: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Channels</option>
              <option value="online">Online</option>
              <option value="walk-in">Walk-In</option>
            </select>
          </div> */}

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">ค้นหา</label>
            <input
              type="text"
              placeholder="ค้นหา โดยใส่ : ชื่อผู้ใช้, ชื่อสัตว์เลี้ยง, หรือเลข Booking ID"
              value={filter.search}
              onChange={(e) => setFilter({ ...filter, search: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Booking ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ลูกค้า
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  สัตว์เลี้ยง 
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  เช็คอิน 
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  เช็คเอาท์
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  จองเมื่อเวลา
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  โซน
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  สถานะการชำระเงิน
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  สถานะ
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ยกเลิก
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  รวม
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan="12" className="px-6 py-8 text-center text-gray-500">
                    No bookings found
                  </td>
                </tr>
              ) : (
                filteredBookings.map((booking) => (
                  <tr key={booking._id} className="hover:bg-gray-50 border-l-4 border-transparent hover:border-blue-500">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">
                      #{booking._id.slice(-6)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {booking.customer?.displayName || booking.customer?.username}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <div>
                        <p className="font-medium">{booking.pet?.name} ({booking.pet?.type})</p>
                        {booking.pet?.status === 'approved_with_vaccine_required' && (
                          <p className="text-xs text-yellow-600 mt-1">⚠️ Vaccination required</p>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(booking.checkInDate).toLocaleDateString('th-TH')}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(booking.checkOutDate).toLocaleDateString('th-TH')}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(booking.createdAt).toLocaleString('th-TH', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false
                      })}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {booking.zone ? (
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs font-medium">
                          {booking.zone?.zoneName || 'Zone'}
                        </span>
                      ) : (
                        <span className="text-gray-500 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          booking.paymentStatus === 'paid'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {booking.paymentStatus === 'paid' ? '💳 Paid' : '🔴 Pending'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(
                          booking.status,
                          booking.paymentStatus
                        )}`}
                      >
                        {booking.status === 'pending' && booking.paymentStatus === 'pending'
                          ? '🔵 รอดำเนินการ'
                          : booking.status === 'pending' && booking.paymentStatus === 'paid'
                          ? '🔵 รอดำเนินการ'
                          : booking.status === 'confirmed'
                          ? '✅ ได้รับการอนุมัติ'
                          : booking.status === 'rejected'
                          ? '❌ ปฏิเสธ'
                          : booking.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {booking.cancellationRequest && booking.cancellationRequest.status === 'pending' ? (
                        <button
                          onClick={() => setCancellationModal(booking)}
                          className="px-3 py-1.5 text-xs font-medium text-orange-700 bg-orange-100 border border-orange-300 rounded hover:bg-orange-200 transition-colors"
                        >
                          ▶ รอการอนุมัติยกเลิก
                        </button>
                      ) : (
                        <span className="text-gray-500 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">
                      <div>
                        <div>
                          ฿{(booking.finalPrice || booking.totalPrice || 0).toLocaleString()}
                        </div>
                        {booking.appliedPromotion && booking.appliedPromotion.discountAmount > 0 && (
                          <div className="text-xs text-red-600 line-through">
                            ฿{booking.totalPrice.toLocaleString()}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <div className="flex flex-col space-y-1">
                        
                        {booking.status === 'pending' && booking.paymentStatus === 'paid' && (
                          <button
                            onClick={() => handleStatusChange(booking._id, 'confirmed')}
                            className="text-green-600 hover:text-green-700 font-medium text-xs"
                          >
                            ✓ Approve
                          </button>
                        )}
                        {booking.status === 'pending' && booking.paymentStatus === 'paid' && (
                          <button
                            onClick={() => setRejectionBooking(booking)}
                            className="text-red-600 hover:text-red-700 font-medium text-xs"
                          >
                            ✕ Reject
                          </button>
                        )}
                        <button
                          onClick={() => handleViewBooking(booking)}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          รายละเอียด
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Summary */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="text-center">
            <p className="text-sm text-gray-600">Total</p>
            <p className="text-2xl font-bold text-gray-800">{allBookings.length}</p>
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-600">Pending</p>
            <p className="text-2xl font-bold text-yellow-600">
              {allBookings.filter((b) => b.status === 'pending').length}
            </p>
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-600">Confirmed</p>
            <p className="text-2xl font-bold text-blue-600">
              {allBookings.filter((b) => b.status === 'confirmed').length}
            </p>
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-600">Checked-In</p>
            <p className="text-2xl font-bold text-green-600">
              {allBookings.filter((b) => b.status === 'checked-in').length}
            </p>
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-600">Total Revenue</p>
            <p className="text-2xl font-bold text-purple-600">
              ฿{allBookings.reduce((sum, b) => sum + (b.finalPrice || b.totalPrice || 0), 0).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Cancellation Approval Modal */}
      {cancellationModal && (
        <div className="modal-overlay">
          <div className="modal-dialog" style={{ maxHeight: '85vh' }}>
            <div className="modal-header">
              <h3 className="modal-title">📋 ตรวจสอบคำขอยกเลิกการจอง</h3>
              <button
                onClick={() => {
                  setCancellationModal(null);
                  setRejectionModalReason('');
                }}
                className="modal-close-btn"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="modal-body">
              {/* Booking Info */}
              <div className="detail-grid mb-6 pb-4 border-b border-gray-200">
                <div className="detail-item">
                  <label>ลูกค้า</label>
                  <div className="detail-value">{cancellationModal.customer?.displayName}</div>
                </div>
                <div className="detail-item">
                  <label>สัตว์เลี้ยง</label>
                  <div className="detail-value">{cancellationModal.pet?.name}</div>
                </div>
                <div className="detail-item">
                  <label>Check-in</label>
                  <div className="detail-value">{new Date(cancellationModal.checkInDate).toLocaleDateString('th-TH')}</div>
                </div>
                <div className="detail-item">
                  <label>Booking ID</label>
                  <div className="detail-value">#{cancellationModal._id.slice(-6)}</div>
                </div>
              </div>

              {/* Cancellation Reason */}
              <div className="detail-section">
                <div className="section-title">📝 เหตุผลการยกเลิก</div>
                <div className="detail-item">
                  <p className="detail-value">{cancellationModal.cancellationRequest?.reason}</p>
                </div>
              </div>

              {/* Refund Info */}
              {(() => {
                const refund = calculateRefund(cancellationModal);
                return (
                  <div className="detail-section">
                    <div className="section-title">💰 ข้อมูลการคืนเงิน</div>
                    <div style={{ backgroundColor: '#f0fdf4', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #dcfce7' }}>
                      <div className="detail-grid">
                        <div className="detail-item">
                          <label>เหลือก่อน Check-in</label>
                          <div className={`detail-value ${refund.daysRemaining < 0 ? 'text-red-600' : 'text-green-600'}`} style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
                            {Math.max(refund.daysRemaining, 0)} วัน
                          </div>
                        </div>
                        <div className="detail-item">
                          <label>อัตราคืนเงิน</label>
                          <div className="detail-value" style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#16a34a' }}>
                            {refund.percentage}%
                          </div>
                        </div>
                      </div>
                      <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #dcfce7' }}>
                        <p style={{ fontSize: '0.75rem', color: '#6b7280', textTransform: 'uppercase', marginBottom: '0.25rem' }}>จำนวนเงินที่จะคืน</p>
                        <p style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#166534', marginBottom: '0.25rem' }}>฿{refund.amount.toLocaleString()}</p>
                        <p style={{ fontSize: '0.75rem', color: '#6b7280' }}>จากยอดชำระ ฿{refund.baseAmount.toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Submission Info */}
              <div className="detail-section">
                <p style={{ fontSize: '0.75rem', color: '#6b7280' }}>ส่งคำขอเมื่อ {new Date(cancellationModal.cancellationRequest?.submittedAt).toLocaleString('th-TH')}</p>
              </div>
            </div>

            <div className="modal-footer" style={{ flexDirection: 'column', gap: '0' }}>
              {/* Reject Section */}
              <div style={{ marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '1px solid #e5e7eb', width: '100%' }}>
                <p style={{ fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.75rem' }}>หรือปฏิเสธคำขอ</p>
                <textarea
                  value={rejectionModalReason}
                  onChange={(e) => setRejectionModalReason(e.target.value)}
                  placeholder="เหตุผลในการปฏิเสธ (ถ้าหากต้องการปฏิเสธ)..."
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '0.375rem', fontSize: '0.875rem', marginBottom: '0.75rem' }}
                  rows="3"
                />
                <button
                  onClick={() => {
                    if (rejectionModalReason.trim()) {
                      handleRejectCancellation(cancellationModal._id, rejectionModalReason);
                      setCancellationModal(null);
                      setRejectionModalReason('');
                    }
                  }}
                  disabled={!rejectionModalReason.trim() || cancellationLoading[cancellationModal._id] === 'approving' || cancellationLoading[cancellationModal._id] === 'rejecting'}
                  style={{
                    width: '100%',
                    padding: '0.625rem 1rem',
                    fontSize: '0.875rem',
                    fontWeight: '700',
                    color: 'white',
                    backgroundColor: cancellationLoading[cancellationModal._id] === 'rejecting' || !rejectionModalReason.trim() ? '#d1d5db' : '#ef4444',
                    borderRadius: '0.375rem',
                    border: 'none',
                    cursor: !rejectionModalReason.trim() ? 'not-allowed' : 'pointer',
                    transition: 'background-color 0.2s'
                  }}
                >
                  {cancellationLoading[cancellationModal._id] === 'rejecting' ? '⏳ กำลังปฏิเสธ...' : '❌ ปฏิเสธ'}
                </button>
              </div>

              {/* Approve & Cancel Buttons */}
              <div style={{ display: 'flex', gap: '1rem', width: '100%' }}>
                <button
                  onClick={() => {
                    setCancellationModal(null);
                    setRejectionModalReason('');
                  }}
                  className="btn btn-secondary-large"
                  style={{ flex: 1 }}
                >
                  ยกเลิก
                </button>
                <button
                  onClick={() => {
                    handleApproveCancellation(cancellationModal._id);
                    setCancellationModal(null);
                    setRejectionModalReason('');
                  }}
                  disabled={cancellationLoading[cancellationModal._id] === 'approving' || cancellationLoading[cancellationModal._id] === 'rejecting'}
                  style={{
                    flex: 1,
                    padding: '0.75rem 1.5rem',
                    fontSize: '0.95rem',
                    fontWeight: '600',
                    border: 'none',
                    borderRadius: '0.5rem',
                    color: 'white',
                    backgroundColor: cancellationLoading[cancellationModal._id] === 'approving' || cancellationLoading[cancellationModal._id] === 'rejecting' ? '#d1d5db' : '#10b981',
                    cursor: cancellationLoading[cancellationModal._id] === 'approving' ? 'not-allowed' : 'pointer',
                    transition: 'background-color 0.2s'
                  }}
                >
                  {cancellationLoading[cancellationModal._id] === 'approving' ? '⏳ กำลังอนุมัติ...' : '✅ อนุมัติ'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rejection Modal */}
      {rejectionBooking && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <h2 className="text-xl font-semibold text-gray-800 mb-4">❌ ปฏิเสธการจอง</h2>
              
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-gray-700">
                  <strong>ลูกค้า:</strong> {rejectionBooking.customer?.displayName}
                </p>
                <p className="text-sm text-gray-700 mt-1">
                  <strong>สัตว์เลี้ยง:</strong> {rejectionBooking.pet?.name}
                </p>
                <p className="text-sm text-gray-700 mt-1">
                  <strong>Refund:</strong> ฿{rejectionBooking.totalPrice.toLocaleString()} (100%)
                </p>
              </div>

              <label className="block text-sm font-semibold text-gray-700 mb-2">
                เหตุผลในการปฏิเสธ *
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="โปรดระบุเหตุผลในการปฏิเสธการจอง..."
                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:border-red-500 mb-4"
                rows="4"
              />

              <p className="text-xs text-gray-600 mb-4">
                ⚠️ ลูกค้าจะได้รับแจ้งเตือนพร้อมเหตุผล และจะออก refund เต็มจำนวนภายใน 3-7 วันทำการ
              </p>

              <div className="flex space-x-3">
                <button
                  onClick={() => {
                    setRejectionBooking(null);
                    setRejectionReason('');
                  }}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 font-medium py-2 px-4 rounded-lg transition-colors"
                  disabled={isRejecting}
                >
                  ยกเลิก
                </button>
                <button
                  onClick={handleRejectBooking}
                  disabled={isRejecting || !rejectionReason.trim()}
                  className="flex-1 bg-red-500 hover:bg-red-600 disabled:bg-gray-400 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                >
                  {isRejecting ? 'กำลังปฏิเสธ...' : 'ยืนยันปฏิเสธ'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Booking Details Modal */}
      {selectedBooking && (
        <BookingDetailsModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          booking={selectedBooking}
        />
      )}
    </div>
  );
};

export default BookingsManagement;
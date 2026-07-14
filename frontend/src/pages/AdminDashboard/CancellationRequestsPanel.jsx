import React, { useState, useEffect } from 'react';
import axios from 'axios';

const CancellationRequestsPanel = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [actionLoading, setActionLoading] = useState({});
  const [message, setMessage] = useState('');

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  useEffect(() => {
    fetchCancellationRequests();
  }, []);

  const fetchCancellationRequests = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_BASE_URL}/api/bookings/cancellation-requests/pending`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data.success) {
        setRequests(response.data.data.cancellationRequests);
      }
    } catch (error) {
      console.error('Error fetching cancellation requests:', error);
      setMessage('ไม่สามารถโหลดคำขอยกเลิกการจองได้');
    } finally {
      setLoading(false);
    }
  };

  const calculateRefund = (checkInDate, totalPrice) => {
    const now = new Date();
    const checkIn = new Date(checkInDate);
    const millisecondsPerDay = 1000 * 60 * 60 * 24;
    const daysRemaining = Math.ceil((checkIn - now) / millisecondsPerDay);

    let refundPercentage = 0;
    if (daysRemaining >= 10) {
      refundPercentage = 100;
    } else if (daysRemaining >= 4) {
      refundPercentage = 50;
    }

    return {
      percentage: refundPercentage,
      amount: Math.round((totalPrice * refundPercentage) / 100),
      daysRemaining,
    };
  };

  const handleApproveCancellation = async (bookingId) => {
    try {
      setActionLoading({ ...actionLoading, [bookingId]: 'approving' });
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `${API_BASE_URL}/api/bookings/${bookingId}/approve-cancellation`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data.success) {
        setMessage('✅ คำขอยกเลิกการจองได้รับการอนุมัติ');
        setRequests(requests.filter((r) => r._id !== bookingId));
        setExpandedId(null);
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (error) {
      setMessage('❌ เกิดข้อผิดพลาดในการอนุมัติ');
      console.error('Error approving cancellation:', error);
    } finally {
      setActionLoading({ ...actionLoading, [bookingId]: null });
    }
  };

  const handleRejectCancellation = async (bookingId, reason) => {
    if (!reason.trim()) {
      setMessage('⚠️ โปรดระบุเหตุผลในการปฏิเสธ');
      return;
    }

    try {
      setActionLoading({ ...actionLoading, [bookingId]: 'rejecting' });
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `${API_BASE_URL}/api/bookings/${bookingId}/reject-cancellation`,
        { reason },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data.success) {
        setMessage('✅ คำขอยกเลิกการจองถูกปฏิเสธ');
        setRequests(requests.filter((r) => r._id !== bookingId));
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (error) {
      setMessage('❌ เกิดข้อผิดพลาดในการปฏิเสธ');
      console.error('Error rejecting cancellation:', error);
    } finally {
      setActionLoading({ ...actionLoading, [bookingId]: null });
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex items-center justify-center h-32">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-md p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-800">📋 คำขอยกเลิกการจองรอการอนุมัติ</h3>
        <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-semibold">
          {requests.length}
        </span>
      </div>

      {message && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          {message}
        </div>
      )}

      {requests.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p className="text-lg">✅ ไม่มีคำขอยกเลิกการจองรอการอนุมัติ</p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => {
            const refundInfo = calculateRefund(request.checkInDate, request.totalPrice);
            const isExpanded = expandedId === request._id;

            return (
              <div key={request._id} className="border border-gray-200 rounded-lg overflow-hidden">
                <div
                  className="p-4 bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : request._id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <span className="text-2xl">
                          {request.pet?.type === 'dog' ? '🐕' : '🐈'}
                        </span>
                        <div>
                          <p className="font-semibold text-gray-800">
                            {request.customer?.displayName || request.customer?.username}
                          </p>
                          <p className="text-sm text-gray-600">
                            {request.pet?.name} • 
                            <span className="ml-1">
                              {new Date(request.checkInDate).toLocaleDateString('th-TH')}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <p className="text-sm text-gray-600">Refund</p>
                        <p className="font-semibold text-gray-800">
                          {refundInfo.percentage}% (฿{refundInfo.amount.toLocaleString()})
                        </p>
                      </div>
                      <span className="text-2xl">
                        {isExpanded ? '▼' : '▶'}
                      </span>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-4 border-t border-gray-200 bg-white space-y-4">
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                      <p className="text-sm font-semibold text-gray-700 mb-2">📌 เหตุผลการยกเลิก:</p>
                      <p className="text-gray-700">{request.cancellationRequest?.reason}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">วันที่ส่งคำขอ</p>
                        <p className="font-semibold text-gray-800">
                          {new Date(request.cancellationRequest?.submittedAt).toLocaleDateString('th-TH')}
                        </p>
                      </div>
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">วันก่อน Check-in</p>
                        <p className="font-semibold text-gray-800">
                          {refundInfo.daysRemaining} วัน
                        </p>
                      </div>
                    </div>

                    <div className="border-t pt-4">
                      <p className="text-sm font-semibold text-gray-700 mb-3">การจัดการ:</p>
                      <div className="space-y-2">
                        <button
                          onClick={() => handleApproveCancellation(request._id)}
                          disabled={actionLoading[request._id] !== null}
                          className="w-full bg-green-500 hover:bg-green-600 disabled:bg-gray-400 text-white py-2 px-4 rounded-lg font-medium transition-colors"
                        >
                          {actionLoading[request._id] === 'approving' ? 'กำลังอนุมัติ...' : '✅ อนุมัติการยกเลิก'}
                        </button>
                        <RejectionForm
                          onReject={(reason) => handleRejectCancellation(request._id, reason)}
                          isLoading={actionLoading[request._id] === 'rejecting'}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const RejectionForm = ({ onReject, isLoading }) => {
  const [showForm, setShowForm] = useState(false);
  const [reason, setReason] = useState('');

  return (
    <>
      <button
        onClick={() => setShowForm(!showForm)}
        className="w-full bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded-lg font-medium transition-colors"
      >
        ❌ ปฏิเสธการยกเลิก
      </button>

      {showForm && (
        <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="เหตุผลในการปฏิเสธ..."
            className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-red-500 mb-2"
            rows="2"
          />
          <div className="flex space-x-2">
            <button
              onClick={() => {
                onReject(reason);
                setReason('');
                setShowForm(false);
              }}
              disabled={isLoading || !reason.trim()}
              className="flex-1 bg-red-500 hover:bg-red-600 disabled:bg-gray-400 text-white py-2 rounded-lg font-medium transition-colors"
            >
              {isLoading ? 'กำลังปฏิเสธ...' : 'ยืนยัน'}
            </button>
            <button
              onClick={() => {
                setShowForm(false);
                setReason('');
              }}
              className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 py-2 rounded-lg font-medium transition-colors"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default CancellationRequestsPanel;

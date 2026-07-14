import React from 'react';
import { format } from 'date-fns';
import { th } from 'date-fns/locale';
// ติดตั้ง npm i date-fns เพิ่มเพื่อใช้หน้าต่างรายละอียด booking

import './ModalDetails.css';

const BookingDetailsModal = ({ isOpen, onClose, booking }) => {
  if (!isOpen || !booking) return null;

  const formatDate = (date) => {
    return format(new Date(date), 'dd MMMM yyyy', { locale: th });
  };

  const formatThaiDateTime = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('th-TH', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  };

  const getStatusBadgeClass = (status) => {
    const statusClasses = {
      'pending': 'status-badge bg-yellow-500',
      'confirmed': 'status-badge bg-blue-500',
      'checked-in': 'status-badge bg-green-500',
      'checked-out': 'status-badge bg-gray-500',
      'cancelled': 'status-badge bg-red-500',
      'rejected': 'status-badge bg-red-500'
    };
    return statusClasses[status] || 'status-badge bg-gray-500';
  };

  return (
    <div className="modal-overlay">
      <div className="modal-dialog modal-lg">
        <div className="modal-header">
          <h3 className="modal-title">รายละเอียดการจอง</h3>
          <button
            onClick={onClose}
            className="modal-close-btn"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <div className="modal-body modal-body-large">
          <div className="detail-section">
            <div className="section-title">
              สถานะการจอง
              <span className={getStatusBadgeClass(booking.status)}>
                {booking.status}
              </span>
            </div>

            <div className="detail-row">
              <span className="detail-label">⏰ เวลาที่คำขอถูกส่งมา:</span>
              <span className="detail-value">
                {formatThaiDateTime(booking.createdAt)}
              </span>
            </div>
          </div>

          <div className="detail-section">
            <div className="section-title">ข้อมูลลูกค้า</div>
            <div className="owner-details-card">
              <div className="detail-grid">
                <div className="detail-item">
                  <label>ชื่อ</label>
                  <div className="detail-value">{booking.customer?.displayName}</div>
                </div>
                <div className="detail-item">
                  <label>อีเมล</label>
                  <div className="detail-value">{booking.customer?.email}</div>
                </div>
                <div className="detail-item">
                  <label>เบอร์โทร</label>
                  <div className="detail-value">{booking.customer?.phone}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="detail-section">
            <div className="section-title">ข้อมูลสัตว์เลี้ยง</div>
            <div className="detail-grid">
              <div className="detail-item">
                <label>ชื่อ</label>
                <div className="detail-value">{booking.pet?.name}</div>
              </div>
              <div className="detail-item">
                <label>ประเภท</label>
                <div className="detail-value">{booking.pet?.type}</div>
              </div>
              <div className="detail-item">
                <label>สายพันธุ์</label>
                <div className="detail-value">{booking.pet?.species}</div>
              </div>
              <div className="detail-item">
                <label>น้ำหนัก</label>
                <div className="detail-value">{booking.pet?.weight} kg</div>
              </div>
            </div>
          </div>

          <div className="detail-section">
            <div className="section-title">ข้อมูลการจอง</div>
            <div className="detail-grid">
              <div className="detail-item">
                <label>วันที่เช็คอิน</label>
                <div className="detail-value">
                  {formatDate(booking.checkInDate)} {booking.checkInTime}
                </div>
              </div>
              <div className="detail-item">
                <label>วันที่เช็คเอาท์</label>
                <div className="detail-value">
                  {formatDate(booking.checkOutDate)} {booking.checkOutTime}
                </div>
              </div>
              <div className="detail-item">
                <label>ระยะเวลา</label>
                <div className="detail-value">{booking.duration} วัน</div>
              </div>
              <div className="detail-item">
                <label>โซน</label>
                <div className="detail-value">{booking.zone?.zoneName}</div>
              </div>
            </div>
          </div>

          {booking.additionalServices && booking.additionalServices.length > 0 && (
            <div className="detail-section">
              <div className="section-title">บริการเสริม</div>
              <div className="detail-grid">
                {booking.additionalServices.map((service, index) => (
                  <div key={index} className="detail-item">
                    <label>{service.service?.name}</label>
                    <div className="detail-value">{service.price} บาท</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {booking.additionalVaccines && booking.additionalVaccines.length > 0 && (
            <div className="detail-section">
              <div className="section-title">วัคซีน</div>
              <div className="detail-grid">
                {booking.additionalVaccines.map((vaccine, index) => (
                  <div key={index} className="detail-item">
                    <label>{vaccine.name}</label>
                    <div className="detail-value">{vaccine.price} บาท</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pricing Breakdown */}
          <div className="detail-section">
            <div className="section-title">📋 รายละเอียดราคา</div>
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              {/* Base Price */}
              <div className="flex justify-between items-center pb-3 border-b border-gray-200">
                <div>
                  <div className="font-medium text-gray-700">🏠 ห้องพัก ({booking.zone?.zoneName})</div>
                  <div className="text-sm text-gray-500">
                    {booking.duration} วัน × ฿{booking.zone?.dailyRate || '—'}/วัน
                  </div>
                </div>
                <div className="font-semibold text-gray-900">
                  ฿{booking.basePrice?.toLocaleString() || '—'}
                </div>
              </div>

              {/* Additional Costs Added */}
              {(booking.additionalServices && booking.additionalServices.length > 0) ||
               (booking.additionalVaccines && booking.additionalVaccines.length > 0) ? (
                <div className="pb-3 border-b border-gray-200">
                  <div className="font-medium text-orange-600 mb-2">➕ ค่าบริการเพิ่มเติม</div>

                  {booking.additionalServices && booking.additionalServices.map((service, index) => (
                    <div key={index} className="flex justify-between items-center text-sm ml-4 mb-1">
                      <span className="text-gray-600">- {service.service?.name}</span>
                      <span className="text-orange-600 font-medium">+฿{service.price?.toLocaleString() || '0'}</span>
                    </div>
                  ))}

                  {booking.additionalVaccines && booking.additionalVaccines.map((vaccine, index) => (
                    <div key={index} className="flex justify-between items-center text-sm ml-4 mb-1">
                      <span className="text-gray-600">- {vaccine.name} (วัคซีน)</span>
                      <span className="text-orange-600 font-medium">+฿{vaccine.price?.toLocaleString() || '0'}</span>
                    </div>
                  ))}

                  <div className="flex justify-between items-center pt-2 border-t border-gray-200 ml-4">
                    <span className="text-sm font-medium text-orange-700">รวมค่าบริการเพิ่มเติม:</span>
                    <span className="text-orange-700 font-semibold">
                      +฿{((booking.additionalServices?.reduce((sum, s) => sum + (s.price || 0), 0) || 0) +
                          (booking.additionalVaccines?.reduce((sum, v) => sum + (v.price || 0), 0) || 0)).toLocaleString()}
                    </span>
                  </div>
                </div>
              ) : null}

              {/* Extra Charges (Added by Staff/Admin) */}
              {booking.additionalCharges && booking.additionalCharges.length > 0 && (
                <div className="pb-3 border-b border-gray-200">
                  <div className="font-medium text-purple-600 mb-2">💳 ค่าบริการพิเศษ (เพิ่มโดยเจ้าหน้าที่)</div>
                  {booking.additionalCharges.map((charge, index) => (
                    <div key={index} className="ml-4 mb-3 bg-white rounded-lg p-3 border border-purple-100">
                      <div className="flex justify-between items-start mb-1">
                        <div className="flex-1">
                          <span className="text-gray-800 font-medium">{charge.reason}</span>
                          {charge.note && (
                            <p className="text-xs text-gray-500 mt-1">หมายเหตุ: {charge.note}</p>
                          )}
                          <div className="text-xs text-gray-400 mt-1">
                            เพิ่มโดย: {charge.createdBy?.displayName || charge.createdBy?.username || 'ระบบ'} ({charge.createdByRole || '-'})
                            {charge.createdAt && ` • ${formatThaiDateTime(charge.createdAt)}`}
                          </div>
                          {charge.status === 'paid' && charge.paidBy && (
                            <div className="text-xs text-green-600 mt-1">
                              ชำระแล้วโดย: {charge.paidBy?.displayName || charge.paidBy?.username}
                              {charge.paidAt && ` • ${formatThaiDateTime(charge.paidAt)}`}
                            </div>
                          )}
                        </div>
                        <div className="text-right ml-3">
                          <span className={`font-semibold ${
                            charge.status === 'paid' ? 'text-green-600' : 
                            charge.status === 'void' ? 'text-gray-400 line-through' : 
                            'text-purple-600'
                          }`}>
                            +฿{charge.amount?.toLocaleString() || '0'}
                          </span>
                          <div className={`text-xs mt-1 px-2 py-0.5 rounded-full inline-block ${
                            charge.status === 'paid' ? 'bg-green-100 text-green-700' :
                            charge.status === 'void' ? 'bg-gray-100 text-gray-500' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>
                            {charge.status === 'paid' ? 'ชำระแล้ว' : 
                             charge.status === 'void' ? 'ยกเลิก' : 'รอชำระ'}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between items-center pt-2 border-t border-purple-200 ml-4">
                    <span className="text-sm font-medium text-purple-700">รวมค่าบริการพิเศษ:</span>
                    <span className="text-purple-700 font-semibold">
                      +฿{(booking.additionalCharges
                        .filter(c => c.status !== 'void')
                        .reduce((sum, c) => sum + (c.amount || 0), 0)).toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {/* Promotion Discount */}
              {booking.appliedPromotion && booking.appliedPromotion.discountAmount > 0 && (
                <div className="pb-3 border-b border-gray-200">
                  <div className="font-medium text-green-600 mb-2">➖ โปรโมชั่นและส่วนลด</div>
                  <div className="flex justify-between items-center ml-4">
                    <div>
                      <div className="text-sm text-gray-600">{booking.appliedPromotion.promotionName}</div>
                      <div className="text-xs text-gray-500">โปรโมชั่น</div>
                    </div>
                    <div className="font-semibold text-green-600">
                      -฿{booking.appliedPromotion.discountAmount.toLocaleString()}
                    </div>
                  </div>
                </div>
              )}

              {/* Subtotal Before Discounts */}
              <div className="pb-3 border-b border-gray-200 bg-blue-50 rounded-lg p-3">
                <div className="flex justify-between items-center">
                  <p className="text-sm font-medium text-gray-700">ยอดรวมก่อนส่วนลด:</p>
                  <p className="text-lg font-semibold text-gray-900">
                    ฿{(booking.basePrice +
                        (booking.additionalServices?.reduce((sum, s) => sum + (s.price || 0), 0) || 0) +
                        (booking.additionalVaccines?.reduce((sum, v) => sum + (v.price || 0), 0) || 0) +
                        (booking.additionalCharges?.filter(c => c.status !== 'void').reduce((sum, c) => sum + (c.amount || 0), 0) || 0)
                       )?.toLocaleString() || '—'}
                  </p>
                </div>
              </div>

              {/* Total */}
              <div className="flex justify-between items-center pt-2 font-bold text-lg">
                <div className="text-gray-900">💰 ยอดรวมสุทธิ (หลังหักส่วนลด)</div>
                <div className="text-blue-600">
                  ฿{(booking.finalPrice || booking.totalPrice)?.toLocaleString() || '—'}
                </div>
              </div>

              {/* Outstanding Balance */}
              {booking.outstandingBalance > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 mt-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-red-700">⚠️ ยอดค้างชำระ:</span>
                    <span className="text-red-700 font-bold text-lg">
                      ฿{booking.outstandingBalance?.toLocaleString() || '0'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {booking.specialRequests && (
            <div className="detail-section">
              <div className="section-title">หมายเหตุพิเศษ</div>
              <div className="detail-item">
                <div className="detail-value">{booking.specialRequests}</div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary-large"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
};

export default BookingDetailsModal;
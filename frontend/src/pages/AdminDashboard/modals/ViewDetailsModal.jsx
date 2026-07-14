import React, { useState } from 'react';
import axios from 'axios';
import { X, CheckCircle, AlertCircle, Calendar, User, Mail, Phone } from 'lucide-react';
import './Modal.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * 🎯 ViewDetailsModal - หน้าดูรายละเอียดสัตว์เลี้ยง + อนุมัติ/ปฏิเสธ
 * 
 * ฟีเจอร์:
 * 1. แสดงข้อมูลสัตว์เลี้ยงแบบละเอียด
 * 2. สำหรับ pet ที่ status = 'pending':
 *    - มีปุ่ม "อนุมัติ" → เปิดฟอร์มกรอกข้อมูลวัคซีน + วันฝาก + โซน
 *    - มีปุ่ม "ปฏิเสธ" → เปิดฟอร์มกรอกเหตุผล
 * 3. สำหรับ pet ที่ status อื่นๆ → แสดงข้อมูลอย่างเดียว
 */
const ViewDetailsModal = ({ pet, onClose, onApprove, onReject }) => {
  // =============================================
  // 📌 STATE MANAGEMENT
  // =============================================
  
  // สถานะการแสดงฟอร์ม
  const [showApprovalForm, setShowApprovalForm] = useState(false); // แสดงฟอร์มอนุมัติ
  const [showRejectConfirm, setShowRejectConfirm] = useState(false); // แสดงฟอร์มปฏิเสธ
  
  // ข้อมูลการปฏิเสธ
  const [rejectionReason, setRejectionReason] = useState(''); // เหตุผลในการปฏิเสธ
  
  // สถานะการทำงาน
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // ข้อมูลวัคซีน (สำหรับฟอร์มอนุมัติ)
  const [vaccineData, setVaccineData] = useState({
    status: 'OK',
    date: '',
    types: {
      VA: false, VB: false, VC: false, VD: false,
      VE: false, VF: false, VG: false,
    },
  });

  // ข้อมูลการฝาก
  const [boardingData, setBoardingData] = useState({
    startDate: '',
    endDate: '',
    boardingDays: 0,
  });

  // โซน
  const [zone, setZone] = useState('');

  // =============================================
  // 📋 CONSTANT DATA
  // =============================================
  
  const vaccineTypes = [
    { code: 'VA', name: 'Rabies (VA)', description: 'Required • Rabies', required: true },
    { code: 'VB', name: 'DHPP/DHPPV (VB)', description: 'Required • Core Combo', required: true },
    { code: 'VC', name: 'Bordetella (VC)', description: 'Kennel Cough', required: false },
    { code: 'VD', name: 'Leptospirosis (VD)', description: 'Bacterial Protection', required: false },
    { code: 'VE', name: 'FVRCP (VE)', description: 'Feline Viral Protection', required: false },
    { code: 'VF', name: 'FeLV (VF)', description: 'Feline Leukemia Virus', required: false },
    { code: 'VG', name: 'FIV (VG)', description: 'Feline Immunodeficiency Virus', required: false },
  ];

  const zones = ['Cat Zone', 'Small Dog Zone', 'Large Dog Zone'];

  // =============================================
  // 🔧 HANDLER FUNCTIONS
  // =============================================

  // จัดการการติ๊ก/ยกเลิกวัคซีน
  const handleVaccineToggle = (code) => {
    setVaccineData(prev => ({
      ...prev,
      types: { ...prev.types, [code]: !prev.types[code] },
    }));
  };

  // จัดการเมื่อเปลี่ยนวันเข้าฝาก - คำนวณจำนวนวันอัตโนมัติ
  const handleBoardingStartChange = (e) => {
    const startDate = e.target.value;
    const newData = { ...boardingData, startDate };
    
    if (startDate && newData.endDate) {
      const days = Math.ceil((new Date(newData.endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24));
      newData.boardingDays = Math.max(0, days);
    }
    
    setBoardingData(newData);
    setError('');
  };

  // จัดการเมื่อเปลี่ยนวันออกฝาก - คำนวณจำนวนวันอัตโนมัติ
  const handleBoardingEndChange = (e) => {
    const endDate = e.target.value;
    const newData = { ...boardingData, endDate };
    
    if (newData.startDate && endDate) {
      const days = Math.ceil((new Date(endDate) - new Date(newData.startDate)) / (1000 * 60 * 60 * 24));
      newData.boardingDays = Math.max(0, days);
    }
    
    setBoardingData(newData);
    setError('');
  };

  // ตรวจสอบข้อมูลก่อนอนุมัติ
  const validateApproval = () => {
    if (!boardingData.startDate) {
      setError('กรุณากรอกวันเข้าฝาก');
      return false;
    }
    if (!boardingData.endDate) {
      setError('กรุณากรอกวันออกฝาก');
      return false;
    }
    if (boardingData.boardingDays <= 0) {
      setError('วันออกฝากต้องเป็นวันถัดไปจากวันเข้าฝาก');
      return false;
    }
    if (!zone) {
      setError('กรุณาเลือกโซน');
      return false;
    }
    
    const allRequiredChecked = vaccineTypes
      .filter(v => v.required)
      .every(v => vaccineData.types[v.code]);
    
    if (!allRequiredChecked) {
      setError('กรุณาเลือกวัคซีนบังคับทั้ง 2 ชนิด');
      return false;
    }
    
    if (!vaccineData.date) {
      setError('กรุณากรอกวันที่ฉีดวัคซีน');
      return false;
    }
    
    return true;
  };

  // เปิดฟอร์มอนุมัติ
  const handleApproveClick = () => {
    setShowApprovalForm(true);
    setError('');
  };

  // ยืนยันการอนุมัติ - เรียก API
  const handleApproveSubmit = async () => {
    if (!validateApproval()) return;

    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');

      const response = await axios.put(
        `${API_BASE_URL}/api/pets/${pet._id}/approve`,
        {
          adminVaccineInfo: vaccineData,
          boardingStartDate: boardingData.startDate,
          boardingEndDate: boardingData.endDate,
          zone,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSuccessMessage('✅ อนุมัติสำเร็จ!');
        setTimeout(() => {
          onApprove(); // เรียก callback เพื่อ refresh data
          onClose(); // ปิด modal
        }, 1500);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'เกิดข้อผิดพลาด');
    } finally {
      setLoading(false);
    }
  };

  // เปิดฟอร์มปฏิเสธ
  const handleRejectClick = () => {
    setShowRejectConfirm(true);
    setError('');
  };

  // ยืนยันการปฏิเสธ - เรียก API
  const handleRejectConfirm = async () => {
    if (!rejectionReason.trim()) {
      setError('กรุณาระบุเหตุผล');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');

      const response = await axios.put(
        `${API_BASE_URL}/api/pets/${pet._id}/reject`,
        { rejectionReason: rejectionReason.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setSuccessMessage('❌ ปฏิเสธสำเร็จ');
        setTimeout(() => {
          onReject(); // เรียก callback เพื่อ refresh data
          onClose(); // ปิด modal
        }, 1500);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'เกิดข้อผิดพลาด');
    } finally {
      setLoading(false);
    }
  };

  // คำนวณจำนวนวัคซีนที่เลือก
  const checkboxesCount = Object.values(vaccineData.types).filter(Boolean).length;
  const requiredVaccinesList = vaccineTypes.filter(v => v.required);
  const optionalVaccinesList = vaccineTypes.filter(v => !v.required);
  const allRequiredChecked = requiredVaccinesList
    .every(v => vaccineData.types[v.code]);

  // =============================================
  // 🎨 RENDER: Rejection Confirmation Dialog
  // =============================================
  if (showRejectConfirm) {
    return (
      <div className="modal-overlay" onClick={() => setShowRejectConfirm(false)}>
        <div className="modal-dialog" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-header" style={{ borderBottom: '2px solid #dc2626' }}>
            <h2 className="modal-title" style={{ color: '#dc2626' }}>
              ❌ ยืนยันการปฏิเสธ
            </h2>
            <button onClick={() => setShowRejectConfirm(false)} className="modal-close-btn">
              <X size={24} />
            </button>
          </div>

          <div className="modal-body">
            {error && (
              <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
                <AlertCircle size={16} className="inline mr-2" />
                {error}
              </div>
            )}

            {successMessage && (
              <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded text-green-700 text-sm">
                <CheckCircle size={16} className="inline mr-2" />
                {successMessage}
              </div>
            )}

            <div className="p-4 mb-4 bg-red-50 border border-red-200 rounded">
              <p className="text-red-800 font-medium mb-2">
                คุณกำลังจะปฏิเสธ: <strong>{pet.name}</strong>
              </p>
              <p className="text-red-700 text-sm">กรุณาระบุเหตุผลเพื่อให้เจ้าของทราบ</p>
            </div>

            <div>
              <label className="block mb-2 font-semibold text-gray-700">
                เหตุผลในการปฏิเสธ <span className="text-red-500">*</span>
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="เช่น เอกสารวัคซีนไม่ครบถ้วน, ข้อมูลไม่ถูกต้อง..."
                rows="4"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                disabled={loading}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              onClick={() => setShowRejectConfirm(false)}
              disabled={loading}
              className="btn btn-secondary-large"
            >
              ยกเลิก
            </button>
            <button
              onClick={handleRejectConfirm}
              disabled={loading}
              className="btn btn-danger-large"
            >
              {loading ? '⏳ กำลังบันทึก...' : '❌ ยืนยันการปฏิเสธ'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =============================================
  // 🎨 RENDER: Approval Form
  // =============================================
  if (showApprovalForm) {
    return (
      <div className="modal-overlay" onClick={() => setShowApprovalForm(false)}>
        <div className="modal-dialog modal-xl" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div>
              <h2 className="modal-title">✅ อนุมัติสัตว์เลี้ยง</h2>
              <p className="modal-subtitle">{pet.name} 🐾</p>
            </div>
            <button onClick={() => setShowApprovalForm(false)} className="modal-close-btn">
              <X size={24} />
            </button>
          </div>

          <div className="modal-body modal-body-large" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
            {/* Error/Success Messages */}
            {error && (
              <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
                <AlertCircle size={16} className="inline mr-2" />
                {error}
              </div>
            )}

            {successMessage && (
              <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded text-green-700 text-sm">
                <CheckCircle size={16} className="inline mr-2" />
                {successMessage}
              </div>
            )}

            {/* ========== VACCINE SECTION ========== */}
            <div className="border-b pb-6 mb-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">💉 ข้อมูลวัคซีน</h3>

              {/* สถานะวัคซีน - เอาแค่ OK */}
              <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded text-green-700 text-sm flex items-center gap-2">
                <CheckCircle size={18} />
                <span>สถานะวัคซีน: ใช้ได้</span>
              </div>

              {/* วันที่ฉีดวัคซีน */}
              <div className="vaccine-section mb-4">
                <h4 className="section-title mb-3">📅 วันที่ฉีดวัคซีน</h4>
                <input
                  type="text"
                  placeholder="MM/YYYY (เช่น 09/2025)"
                  value={vaccineData.date}
                  onChange={(e) => setVaccineData({ ...vaccineData, date: e.target.value })}
                  maxLength="7"
                  className="form-input"
                />
                <p className="text-xs text-gray-500 mt-2">รูปแบบ: MM/YYYY</p>
              </div>

              {/* ประเภทวัคซีน */}
              <div className="vaccine-section">
                <div className="vaccine-section-header">
                  <h4 className="section-title">🩹 ประเภทวัคซีน</h4>
                  <span className="text-sm text-gray-600">
                    {checkboxesCount} / {vaccineTypes.length} เลือกแล้ว
                  </span>
                </div>

                <div className="vaccine-required-banner">
                  <span>🔴 วัคซีนบังคับ</span>
                  <p>Rabies (VA) และ DHPP/DHPPV (VB) ต้องได้รับก่อนอนุมัติ</p>
                </div>

                {requiredVaccinesList.length > 0 && (
                  <div className="vaccine-grid required">
                    {requiredVaccinesList.map(vaccine => (
                      <label key={vaccine.code} className="vaccine-card required">
                        <div className="vaccine-card-header">
                          <input
                            type="checkbox"
                            checked={vaccineData.types[vaccine.code]}
                            onChange={() => handleVaccineToggle(vaccine.code)}
                          />
                          <div className="checkbox-content">
                            <span className="checkbox-name">{vaccine.name}</span>
                            <span className="checkbox-code">{vaccine.code}</span>
                          </div>
                        </div>
                        <span className="checkbox-description">{vaccine.description}</span>
                        <span className="required-chip">Required</span>
                      </label>
                    ))}
                  </div>
                )}

                {optionalVaccinesList.length > 0 && (
                  <div className="vaccine-grid optional">
                    {optionalVaccinesList.map(vaccine => (
                      <label key={vaccine.code} className="vaccine-card">
                        <div className="vaccine-card-header">
                          <input
                            type="checkbox"
                            checked={vaccineData.types[vaccine.code]}
                            onChange={() => handleVaccineToggle(vaccine.code)}
                          />
                          <div className="checkbox-content">
                            <span className="checkbox-name">{vaccine.name}</span>
                            <span className="checkbox-code">{vaccine.code}</span>
                          </div>
                        </div>
                        <span className="checkbox-description">{vaccine.description}</span>
                      </label>
                    ))}
                  </div>
                )}

                <div className="vaccine-status-indicator mt-4">
                  {allRequiredChecked ? (
                    <div className="status-good">
                      <CheckCircle size={20} />
                      <span>วัคซีนบังคับครบถ้วน ✓</span>
                    </div>
                  ) : (
                    <div className="status-warning">
                      <AlertCircle size={20} />
                      <span>กรุณาเลือกวัคซีนบังคับทั้ง {requiredVaccinesList.length} ชนิด</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ========== BOARDING SECTION ========== */}
            <div className="border-b pb-6 mb-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">📅 ข้อมูลการฝากเลี้ยง</h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* วันเข้าฝาก */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    วันเข้าฝาก <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={boardingData.startDate}
                    onChange={handleBoardingStartChange}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  />
                </div>

                {/* วันออกฝาก */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    วันออกฝาก <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={boardingData.endDate}
                    onChange={handleBoardingEndChange}
                    min={boardingData.startDate || new Date().toISOString().split('T')[0]}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  />
                </div>

                {/* จำนวนวัน (อัตโนมัติ) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    จำนวนวัน (อัตโนมัติ)
                  </label>
                  <div className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 flex items-center">
                    <Calendar size={18} className="text-blue-600 mr-2" />
                    <span className="text-lg font-bold text-gray-800">{boardingData.boardingDays}</span>
                    <span className="text-gray-600 ml-2">วัน</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ========== ZONE SECTION ========== */}
            <div className="pb-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4">🏠 การจัดสรรโซน</h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {zones.map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZone(z)}
                    className={`p-4 rounded-lg border-2 transition-all font-medium ${
                      zone === z
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                    }`}
                  >
                    {z === 'Cat Zone' && '🐈 '}
                    {z === 'Small Dog Zone' && '🐕 '}
                    {z === 'Large Dog Zone' && '🐕 '}
                    {z}
                  </button>
                ))}
              </div>
            </div>

            {/* สรุปข้อมูล */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="font-semibold text-gray-800 mb-3">📋 สรุปข้อมูลการอนุมัติ</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">สถานะวัคซีน</p>
                  <p className="font-bold text-green-700">✓ ใช้ได้</p>
                </div>
                <div>
                  <p className="text-gray-600">วันที่ฉีด</p>
                  <p className="font-bold text-gray-800">{vaccineData.date || '-'}</p>
                </div>
                <div>
                  <p className="text-gray-600">วัคซีนที่เลือก</p>
                  <p className="font-bold text-gray-800">{checkboxesCount} ชนิด</p>
                </div>
                <div>
                  <p className="text-gray-600">จำนวนวัน</p>
                  <p className="font-bold text-gray-800">{boardingData.boardingDays} วัน</p>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="modal-footer">
            <button
              onClick={() => setShowApprovalForm(false)}
              disabled={loading}
              className="btn btn-secondary-large"
            >
              ยกเลิก
            </button>
            <button
              onClick={handleApproveSubmit}
              disabled={loading || !allRequiredChecked}
              className="btn btn-primary-large"
            >
              {loading ? '⏳ กำลังบันทึก...' : '✅ ยืนยันการอนุมัติ'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =============================================
  // 🎨 RENDER: Main View Details Modal
  // =============================================
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div>
            <h2 className="modal-title">🐾 รายละเอียดสัตว์เลี้ยง</h2>
            <p className="modal-subtitle">
              {pet.name} • {pet.type === 'dog' ? '🐕 Dog' : '🐈 Cat'}
            </p>
          </div>
          <button onClick={onClose} className="modal-close-btn">
            <X size={24} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body modal-body-large">
          {/* Pet Image */}
          {pet.petImage && (
            <div className="mb-6 text-center">
              <img
                src={pet.petImage}
                alt={pet.name}
                className="max-w-full h-auto rounded-lg shadow-md mx-auto"
                style={{ maxHeight: '300px' }}
              />
            </div>
          )}

          {/* Pet Info Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="info-item">
              <p className="info-label">ชื่อสัตว์เลี้ยง</p>
              <p className="info-value">{pet.name}</p>
            </div>

            <div className="info-item">
              <p className="info-label">ประเภท</p>
              <p className="info-value">
                {pet.type === 'dog' ? '🐕 สุนัข' : '🐈 แมว'}
              </p>
            </div>

            {pet.species && (
              <div className="info-item">
                <p className="info-label">สายพันธุ์</p>
                <p className="info-value">{pet.species}</p>
              </div>
            )}

            {pet.birthYear && (
              <div className="info-item">
                <p className="info-label">อายุ</p>
                <p className="info-value">
                  {new Date().getFullYear() - pet.birthYear} ปี
                </p>
              </div>
            )}

            {pet.weight && (
              <div className="info-item">
                <p className="info-label">น้ำหนัก</p>
                <p className="info-value">{pet.weight} กก.</p>
              </div>
            )}

            {pet.color && (
              <div className="info-item">
                <p className="info-label">สี</p>
                <p className="info-value">{pet.color}</p>
              </div>
            )}

            {pet.gender && (
              <div className="info-item">
                <p className="info-label">เพศ</p>
                <p className="info-value">
                  {pet.gender === 'male' ? 'ผู้' : pet.gender === 'female' ? 'เมีย' : 'ไม่ระบุ'}
                </p>
              </div>
            )}

            <div className="info-item">
              <p className="info-label">สถานะ</p>
              <p className="info-value">
                {pet.status === 'pending' && (
                  <span className="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-sm font-medium">
                    ⏳ รออนุมัติ
                  </span>
                )}
                {pet.status === 'approved' && (
                  <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                    ✅ อนุมัติแล้ว
                  </span>
                )}
                {pet.status === 'rejected' && (
                  <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-sm font-medium">
                    ❌ ปฏิเสธ
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Owner Info */}
          {pet.owner && (
            <div className="border-t pt-4 mb-6">
              <h3 className="text-lg font-bold text-gray-800 mb-3 flex items-center">
                <User size={20} className="mr-2" />
                ข้อมูลเจ้าของ
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="info-item">
                  <p className="info-label">ชื่อ</p>
                  <p className="info-value">{pet.owner.displayName || pet.owner.username}</p>
                </div>
                {pet.owner.email && (
                  <div className="info-item">
                    <p className="info-label flex items-center">
                      <Mail size={16} className="mr-1" /> อีเมล
                    </p>
                    <p className="info-value">{pet.owner.email}</p>
                  </div>
                )}
                {pet.owner.phone && (
                  <div className="info-item">
                    <p className="info-label flex items-center">
                      <Phone size={16} className="mr-1" /> เบอร์โทร
                    </p>
                    <p className="info-value">{pet.owner.phone}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Health Notes */}
          {(pet.healthNotes || pet.allergies || pet.specialNeeds) && (
            <div className="border-t pt-4">
              <h3 className="text-lg font-bold text-gray-800 mb-3">🏥 ข้อมูลสุขภาพ</h3>
              
              {pet.allergies && pet.allergies.length > 0 && (
                <div className="mb-3">
                  <p className="info-label">อาหารที่แพ้</p>
                  <p className="info-value">{pet.allergies.join(', ')}</p>
                </div>
              )}

              {pet.healthNotes && (
                <div className="mb-3">
                  <p className="info-label">หมายเหตุด้านสุขภาพ</p>
                  <p className="info-value">{pet.healthNotes}</p>
                </div>
              )}

              {pet.specialNeeds && (
                <div className="mb-3">
                  <p className="info-label">ความต้องการพิเศษ</p>
                  <p className="info-value">{pet.specialNeeds}</p>
                </div>
              )}
            </div>
          )}

          {/* Vaccine Documents */}
          {pet.vaccineImages && pet.vaccineImages.length > 0 && (
            <div className="border-t pt-4 mt-4">
              <h3 className="text-lg font-bold text-gray-800 mb-3">
                📄 เอกสารวัคซีน ({pet.vaccineImages.length} รายการ)
              </h3>
              <div className="grid grid-cols-2 gap-4">
                {pet.vaccineImages.map((doc, index) => (
                  <div 
                    key={index} 
                    className="relative group cursor-pointer"
                    onClick={() => {
                      // Create a new window and write the image to it
                      const newWindow = window.open('', '_blank');
                      if (newWindow) {
                        newWindow.document.write(`
                          <!DOCTYPE html>
                          <html>
                            <head>
                              <title>เอกสารวัคซีน ${index + 1}</title>
                              <style>
                                body {
                                  margin: 0;
                                  padding: 0;
                                  display: flex;
                                  justify-content: center;
                                  align-items: center;
                                  min-height: 100vh;
                                  background: #000;
                                }
                                img {
                                  max-width: 100%;
                                  max-height: 100vh;
                                  object-fit: contain;
                                }
                              </style>
                            </head>
                            <body>
                              <img src="${doc}" alt="เอกสารวัคซีน ${index + 1}" />
                            </body>
                          </html>
                        `);
                        newWindow.document.close();
                      }
                    }}
                  >
                    {doc.endsWith('.pdf') ? (
                      <div className="w-full h-48 bg-gray-50 rounded-lg border border-gray-200 flex items-center justify-center">
                        <div className="text-center">
                          <span className="text-3xl mb-2 block">📄</span>
                          <span className="text-sm text-gray-600">เอกสาร PDF {index + 1}</span>
                        </div>
                      </div>
                    ) : (
                      <img
                        src={doc}
                        alt={`เอกสารวัคซีน ${index + 1}`}
                        className="w-full h-48 object-cover rounded-lg border border-gray-200"
                      />
                    )}
                    <div
                      className="absolute inset-0 bg-black bg-opacity-0 hover:bg-opacity-30 flex items-center justify-center opacity-0 hover:opacity-100 transition-all duration-200 rounded-lg"
                    >
                      <span className="bg-white text-gray-800 px-4 py-2 rounded-full text-sm font-medium">
                        คลิกเพื่อดูขนาดเต็ม
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer - ปุ่มอนุมัติ/ปฏิเสธ (แสดงเฉพาะ status = 'pending') */}
        <div className="modal-footer">
          <button
            onClick={onClose}
            className="btn btn-secondary-large"
          >
            ปิด
          </button>

          {/* แสดงปุ่มอนุมัติและปฏิเสธเฉพาะเมื่อ status = 'pending' */}
          {pet.status === 'pending' && (
            <>
              <button
                onClick={handleRejectClick}
                className="btn btn-danger-large"
              >
                ❌ ปฏิเสธ
              </button>
              <button
                onClick={handleApproveClick}
                className="btn btn-primary-large"
              >
                ✅ อนุมัติ
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ViewDetailsModal;
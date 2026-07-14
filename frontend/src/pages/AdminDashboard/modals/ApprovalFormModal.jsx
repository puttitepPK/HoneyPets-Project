import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { X, CheckCircle, AlertCircle } from 'lucide-react';
import './Modal.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const ApprovalFormModal = ({ pet, onClose, onSuccess }) => {
  // Approval type state
  const [approvalType, setApprovalType] = useState('fully_vaccinated');

  // Vaccination state - Initialize all vaccine codes with false as defaults
  const [vaccineData, setVaccineData] = useState({
    status: 'OK',
    date: '',
    types: {
      VA: false,
      VB: false,
      VC: false,
      VD: false,
      VE: false,
      VF: false,
      VG: false,
    },
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const vaccineTypes = [
    {
      code: 'VA',
      name: 'Rabies',
      description: '(Required) Rabies Vaccination',
      required: true,
    },
    {
      code: 'VB',
      name: 'DHPP/FVRCP',
      description: '(Required) Main combination vaccine - Dogs: DHPP, Cats: FVRCP',
      required: true,
    },
    {
      code: 'VC',
      name: 'FeLV/Distemper',
      description: 'Feline Leukemia (cats) or Distemper protection',
      required: false,
    },
    {
      code: 'VD',
      name: 'FIV/Feline AIDS',
      description: 'Feline AIDS (cats only)',
      required: false,
    },
    {
      code: 'VE',
      name: 'URI Prevention',
      description: 'Upper Respiratory Infection prevention',
      required: false,
    },
    {
      code: 'VF',
      name: 'Coronavirus',
      description: 'Coronavirus Vaccination',
      required: false,
    },
    {
      code: 'VG',
      name: 'Parasite Control',
      description: 'Fleas and intestinal parasites prevention',
      required: false,
    },
  ];

  // Handle vaccine toggle
  const handleVaccineToggle = (code) => {
    setVaccineData({
      ...vaccineData,
      types: {
        ...vaccineData.types,
        [code]: !vaccineData.types[code],
      },
    });
  };

  // Handle status change
  const handleStatusChange = (newStatus) => {
    setVaccineData({ ...vaccineData, status: newStatus });
  };

  // Handle date change
  const handleDateChange = (e) => {
    setVaccineData({ ...vaccineData, date: e.target.value });
  };

  // Validate form
  const validateForm = () => {
    if (approvalType === 'fully_vaccinated') {
      const requiredVaccines = vaccineTypes.filter(v => v.required);
      const allRequiredChecked = requiredVaccines.every(v => vaccineData.types[v.code]);
      if (!allRequiredChecked) {
        setError('กรุณาเลือกวัคซีนบังคับทั้งหมด (2 ชนิด)');
        return false;
      }

      if (!vaccineData.date) {
        setError('กรุณากรอกวันที่ฉีดวัคซีน');
        return false;
      }
    }

    return true;
  };

  // Handle submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');

      const petStatus = approvalType === 'fully_vaccinated' ? 'approved' : 'approved_with_vaccine_required';

      // 🔥 UPDATED: Remove boardingStartDate, boardingEndDate, zone
      // Only send approval status and vaccine info
      const response = await axios.put(
        `${API_BASE_URL}/api/pets/${pet._id}/approve`,
        {
          status: petStatus,
          adminVaccineInfo: approvalType === 'fully_vaccinated' ? vaccineData : null,
          wantVaccinateAtShop: approvalType === 'vaccine_required',
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        const message = approvalType === 'fully_vaccinated' 
          ? '✅ อนุมัติสัตว์เลี้ยง (ฉีดวัคซีนครบถ้วน)! ลูกค้าสามารถจองวันที่ได้แล้ว' 
          : '🟡 อนุมัติสัตว์เลี้ยง (ต้องฉีดวัคซีนที่ร้าน)! ลูกค้าสามารถจองวันที่ได้แล้ว';
        setSuccessMessage(message);
        setTimeout(() => {
          onSuccess();
          onClose();
        }, 1500);
      }
    } catch (err) {
      console.error('Error approving pet:', err);
      setError(err.response?.data?.message || 'เกิดข้อผิดพลาดในการอนุมัติ');
    } finally {
      setLoading(false);
    }
  };

  const checkboxesCount = Object.values(vaccineData.types).filter(Boolean).length;
  const allRequiredChecked = vaccineTypes
    .filter(v => v.required)
    .every(v => vaccineData.types[v.code]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div>
            <h2 className="modal-title">✅ อนุมัติสัตว์เลี้ยง</h2>
            <p className="text-white text-sm mt-1">
              {pet.name} • {pet.type === 'dog' ? '🐕 สุนัข' : '🐈 แมว'} • {new Date().getFullYear() - pet.birthYear} ปี
            </p>
          </div>
          <button onClick={onClose} className="modal-close-btn">
            <X size={24} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body modal-body-large">
          {/* Error Alert */}
          {error && (
            <div className="p-4 mb-6 bg-red-50 border-l-4 border-red-500 rounded flex items-start gap-3">
              <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
              <div>
                <p className="font-semibold text-red-900">เกิดข้อผิดพลาด</p>
                <p className="text-sm text-red-700 mt-1">{error}</p>
              </div>
            </div>
          )}

          {/* Success Alert */}
          {successMessage && (
            <div className="p-4 mb-6 bg-green-50 border-l-4 border-green-500 rounded flex items-start gap-3">
              <CheckCircle className="text-green-600 flex-shrink-0 mt-0.5" size={20} />
              <div>
                <p className="font-semibold text-green-900">สำเร็จ!</p>
                <p className="text-sm text-green-700 mt-1">{successMessage}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Pet Information Card */}
            <div className="vaccine-pet-info mb-6">
              <div className="flex items-start gap-4">
                {pet.petImage ? (
                  <img
                    src={pet.petImage}
                    alt={pet.name}
                    className="w-20 h-20 rounded-lg object-cover border-2 border-blue-200"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-3xl">
                    {pet.type === 'dog' ? '🐕' : '🐈'}
                  </div>
                )}
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-gray-800">{pet.name}</h3>
                  <p className="text-sm text-gray-600">
                    {pet.species || 'ไม่ระบุพันธุ์'} • {pet.weight} กก.
                  </p>
                  {pet.wantVaccinateAtShop && (
                    <p className="text-sm text-orange-600 font-semibold mt-1">
                      💉 ลูกค้าต้องการฉีดวัคซีนที่ร้าน
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* ========== APPROVAL TYPE SELECTION ========== */}
            <div className="border-b pb-6 mb-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
                <span className="text-2xl mr-2">📋</span> ประเภทการอนุมัติ
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Option 1: Fully Vaccinated */}
                <button
                  type="button"
                  onClick={() => setApprovalType('fully_vaccinated')}
                  className={`p-4 rounded-xl border-2 transition-all text-left ${
                    approvalType === 'fully_vaccinated'
                      ? 'border-green-500 bg-green-50 shadow-md'
                      : 'border-gray-300 bg-white hover:border-gray-400'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center mt-0.5 ${
                      approvalType === 'fully_vaccinated'
                        ? 'border-green-600 bg-green-600'
                        : 'border-gray-400'
                    }`}>
                      {approvalType === 'fully_vaccinated' && (
                        <CheckCircle size={16} className="text-white" />
                      )}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-gray-800 mb-1">
                        ✅ ฉีดวัคซีนครบถ้วน
                      </h4>
                      <p className="text-sm text-gray-600">
                        สัตว์เลี้ยงได้รับการฉีดวัคซีนครบถ้วนแล้ว สามารถจองการฝากได้ทันที
                      </p>
                    </div>
                  </div>
                </button>

                {/* Option 2: Vaccine Required */}
                <button
                  type="button"
                  onClick={() => setApprovalType('vaccine_required')}
                  className={`p-4 rounded-xl border-2 transition-all text-left ${
                    approvalType === 'vaccine_required'
                      ? 'border-orange-500 bg-orange-50 shadow-md'
                      : 'border-gray-300 bg-white hover:border-gray-400'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center mt-0.5 ${
                      approvalType === 'vaccine_required'
                        ? 'border-orange-600 bg-orange-600'
                        : 'border-gray-400'
                    }`}>
                      {approvalType === 'vaccine_required' && (
                        <CheckCircle size={16} className="text-white" />
                      )}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-gray-800 mb-1">
                        💉 ต้องฉีดวัคซีนที่ร้าน
                      </h4>
                      <p className="text-sm text-gray-600">
                        สัตว์เลี้ยงยังไม่ได้ฉีดวัคซีน จะต้องฉีดที่ร้านก่อนเข้าฝาก
                      </p>
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* ========== VACCINE SECTION (Only if fully vaccinated) ========== */}
            {approvalType === 'fully_vaccinated' && (
            <div className="border-b pb-6 mb-6">
              <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
                <span className="text-2xl mr-2">💉</span> ข้อมูลวัคซีน
              </h3>

              {/* Vaccine Status Selection */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  สถานะวัคซีน
                </label>
                <div className="status-buttons">
                  <button
                    type="button"
                    onClick={() => handleStatusChange('OK')}
                    className={`status-btn ${vaccineData.status === 'OK' ? 'active success' : ''}`}
                  >
                    <CheckCircle size={18} />
                    <span>ใช้ได้ (OK)</span>
                  </button>
                  {/* Uncomment if needed
                  <button
                    type="button"
                    onClick={() => handleStatusChange('pending')}
                    className={`status-btn ${vaccineData.status === 'pending' ? 'active warning' : ''}`}
                  >
                    <AlertCircle size={18} />
                    <span>รอการฉีด</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange('expired')}
                    className={`status-btn ${vaccineData.status === 'expired' ? 'active danger' : ''}`}
                  >
                    <AlertCircle size={18} />
                    <span>หมดอายุ</span>
                  </button> */}
                </div>
              </div>

              {/* Date Selection */}
              <div className="vaccine-section mt-4">
                <h4 className="section-title mb-3">📅 วันที่ฉีดวัคซีน</h4>
                <input
                  type="text"
                  placeholder="MM/YYYY (เช่น 09/2025)"
                  value={vaccineData.date}
                  onChange={handleDateChange}
                  maxLength="7"
                  className="form-input"
                />
                <p className="text-xs text-gray-500 mt-2">รูปแบบ: MM/YYYY</p>
              </div>

              {/* Vaccine Types */}
              <div className="vaccine-section mt-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="section-title">🩹 ประเภทวัคซีน</h4>
                  <span className="text-sm text-gray-600">
                    {checkboxesCount} / {vaccineTypes.length} เลือกแล้ว
                  </span>
                </div>

                {/* Required Vaccines */}
                <div className="vaccine-group">
                  <h5 className="vaccine-group-title required-title">
                    ⭐ วัคซีนบังคับ (ต้องเลือกทั้ง 2 ชนิด)
                  </h5>
                  <div className="vaccine-checkboxes">
                    {vaccineTypes
                      .filter(v => v.required)
                      .map(vaccine => (
                        <label key={vaccine.code} className="vaccine-checkbox">
                          <input
                            type="checkbox"
                            checked={vaccineData.types[vaccine.code] || false}
                            onChange={() => handleVaccineToggle(vaccine.code)}
                          />
                          <div className="checkbox-content">
                            <span className="checkbox-name">{vaccine.name}</span>
                            <span className="checkbox-description">{vaccine.description}</span>
                          </div>
                        </label>
                      ))}
                  </div>
                </div>

                {/* Optional Vaccines */}
                <div className="vaccine-group mt-6">
                  <h5 className="vaccine-group-title optional-title">
                    ℹ️ วัคซีนเพิ่มเติม (แนะนำ)
                  </h5>
                  <div className="vaccine-checkboxes">
                    {vaccineTypes
                      .filter(v => !v.required)
                      .map(vaccine => (
                        <label key={vaccine.code} className="vaccine-checkbox">
                          <input
                            type="checkbox"
                            checked={vaccineData.types[vaccine.code] || false}
                            onChange={() => handleVaccineToggle(vaccine.code)}
                          />
                          <div className="checkbox-content">
                            <span className="checkbox-name">{vaccine.name}</span>
                            <span className="checkbox-description">{vaccine.description}</span>
                          </div>
                        </label>
                      ))}
                  </div>
                </div>

                {/* Status Indicator */}
                <div className="vaccine-status-indicator mt-4">
                  {allRequiredChecked ? (
                    <div className="status-good">
                      <CheckCircle size={20} />
                      <span>วัคซีนบังคับครบถ้วน ✓</span>
                    </div>
                  ) : (
                    <div className="status-warning">
                      <AlertCircle size={20} />
                      <span>กรุณาเลือกวัคซีนบังคับทั้ง 2 ชนิด</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            )}

            {/* ========== 🔥 REMOVED SECTIONS ========== */}
            {/* - Boarding Date Section (วันเข้าฝาก/วันออกฝาก) */}
            {/* - Zone Assignment Section (การจัดสรรโซน) */}
            {/* User will book dates separately after approval */}

            {/* Summary Card */}
            <div className="vaccine-summary bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <h4 className="font-semibold text-gray-800 mb-3">📋 สรุปข้อมูลการอนุมัติ</h4>
              
              {approvalType === 'fully_vaccinated' ? (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">ประเภท</p>
                    <p className="font-bold text-green-700">✅ ฉีดวัคซีนครบ</p>
                  </div>
                  <div>
                    <p className="text-gray-600">สถานะวัคซีน</p>
                    <p className="font-bold text-gray-800">{vaccineData.status.toUpperCase()}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">วันที่ฉีด</p>
                    <p className="font-bold text-gray-800">{vaccineData.date || '-'}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">วัคซีนที่เลือก</p>
                    <p className="font-bold text-gray-800">{checkboxesCount} ชนิด</p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">ประเภท</p>
                    <p className="font-bold text-orange-700">💉 ต้องฉีดวัคซีนที่ร้าน</p>
                  </div>
                  <div className="bg-orange-50 p-3 rounded border border-orange-200">
                    <p className="text-xs text-orange-800">
                      <strong>หมายเหตุ:</strong> สัตว์เลี้ยงจะต้องรับวัคซีนที่ร้านก่อนเข้าฝาก 
                      บริการวัคซีนจะถูกรวมในการจองโดยอัตโนมัติ
                    </p>
                  </div>
                </div>
              )}
              
              <div className="mt-4 pt-4 border-t border-blue-300">
                <p className="text-xs text-gray-600">
                  💡 <strong>ขั้นตอนถัดไป:</strong> หลังจากอนุมัติ ลูกค้าจะสามารถจองวันที่ฝากสัตว์เลี้ยงได้เอง
                </p>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="flex-1 px-6 py-3 bg-gray-300 hover:bg-gray-400 text-gray-800 font-medium rounded-lg transition-colors disabled:opacity-50"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={loading || (approvalType === 'fully_vaccinated' && !allRequiredChecked)}
                className="flex-1 px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
                title={
                  approvalType === 'fully_vaccinated' && !allRequiredChecked
                    ? 'กรุณาเลือกวัคซีนบังคับทั้งหมด'
                    : ''
                }
              >
                {loading ? '⏳ กำลังบันทึก...' : '✅ อนุมัติสัตว์เลี้ยง'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ApprovalFormModal;
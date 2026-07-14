import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { X, CheckCircle, AlertCircle } from 'lucide-react';
import './Modal.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const VACCINE_TYPES = [
  {
    code: 'VA',
    name: 'Rabies (VA)',
    description: 'Required • Rabies',
    required: true,
  },
  {
    code: 'VB',
    name: 'DHPP/DHPPV (VB)',
    description: 'Required • Core Combo',
    required: true,
  },
  {
    code: 'VC',
    name: 'Bordetella (VC)',
    description: 'Kennel Cough',
    required: false,
  },
  {
    code: 'VD',
    name: 'Leptospirosis (VD)',
    description: 'Bacterial Protection',
    required: false,
  },
  {
    code: 'VE',
    name: 'FVRCP (VE)',
    description: 'Feline Viral Protection',
    required: false,
  },
  {
    code: 'VF',
    name: 'FeLV (VF)',
    description: 'Feline Leukemia Virus',
    required: false,
  },
  {
    code: 'VG',
    name: 'FIV (VG)',
    description: 'Feline Immunodeficiency Virus',
    required: false,
  },
];

const VaccineManagementModal = ({ pet, onClose, onSave }) => {
  const [vaccineData, setVaccineData] = useState({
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

  const [selectedNotAdministered, setSelectedNotAdministered] = useState({});
  const [selectedPending, setSelectedPending] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [allVaccinesStatus, setAllVaccinesStatus] = useState({});

  // Initialize vaccine status from pet data
  useEffect(() => {
    const statusMap = {};
    VACCINE_TYPES.forEach(vax => {
      statusMap[vax.code] = 'not-administered';
    });

    if (pet.vaccineStatusInfo) {
      Object.keys(pet.vaccineStatusInfo).forEach(code => {
        statusMap[code] = pet.vaccineStatusInfo[code].status || 'not-administered';
      });
    }

    setAllVaccinesStatus(statusMap);

    // Load vaccine date if exists
    if (pet.adminVaccineInfo?.date) {
      setVaccineData(prev => ({
        ...prev,
        date: pet.adminVaccineInfo.date,
      }));
    }
  }, [pet]);

  const getVaccinesByStatus = useCallback((status) => {
    return VACCINE_TYPES.filter(vax => allVaccinesStatus[vax.code] === status);
  }, [allVaccinesStatus]);

  const notAdministeredVaccines = getVaccinesByStatus('not-administered');
  const pendingVaccines = getVaccinesByStatus('pending');
  const completedVaccines = getVaccinesByStatus('completed');

  const selectedNotAdminCount = Object.values(selectedNotAdministered).filter(Boolean).length;
  const selectedPendingCount = Object.values(selectedPending).filter(Boolean).length;

  const handleToggleNotAdministered = (code) => {
    setSelectedNotAdministered(prev => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  const handleTogglePending = (code) => {
    setSelectedPending(prev => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  const handleDateChange = (e) => {
    setVaccineData(prev => ({ ...prev, date: e.target.value }));
  };

  const handleRecordVaccines = async () => {
    try {
      setLoading(true);
      setError('');

      if (!vaccineData.date) {
        setError('กรุณากรอกวันที่ฉีดวัคซีน');
        setLoading(false);
        return;
      }

      const selectedCodes = Object.keys(selectedNotAdministered).filter(
        code => selectedNotAdministered[code]
      );

      if (selectedCodes.length === 0) {
        setError('กรุณาเลือกวัคซีนที่จะบันทึก');
        setLoading(false);
        return;
      }

      const token = localStorage.getItem("token");
      const payload = {
        vaccines: selectedCodes.map(code => ({ code })),
      };

      const response = await axios.put(
        `${API_BASE_URL}/api/vaccine-management/pets/${pet._id}/bulk-update`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        // Update local status
        const newStatus = { ...allVaccinesStatus };
        selectedCodes.forEach(code => {
          newStatus[code] = 'pending';
        });
        setAllVaccinesStatus(newStatus);
        setSelectedNotAdministered({});
      }
    } catch (err) {
      console.error('Error recording vaccines:', err);
      setError(err.response?.data?.message || 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmVaccines = async () => {
    try {
      setLoading(true);
      setError('');

      const selectedCodes = Object.keys(selectedPending).filter(
        code => selectedPending[code]
      );

      if (selectedCodes.length === 0) {
        setError('กรุณาเลือกวัคซีนที่จะยืนยัน');
        setLoading(false);
        return;
      }

      const token = localStorage.getItem("token");
      const payload = {
        vaccines: selectedCodes.map(code => ({ code })),
      };

      const response = await axios.put(
        `${API_BASE_URL}/api/vaccine-management/pets/${pet._id}/confirm-vaccines`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        // Update local status
        const newStatus = { ...allVaccinesStatus };
        selectedCodes.forEach(code => {
          newStatus[code] = 'completed';
        });
        setAllVaccinesStatus(newStatus);
        setSelectedPending({});
      }
    } catch (err) {
      console.error('Error confirming vaccines:', err);
      setError(err.response?.data?.message || 'เกิดข้อผิดพลาดในการยืนยัน');
    } finally {
      setLoading(false);
    }
  };

  const VaccineCard = ({ vaccine, status, isSelected, onToggle }) => {
    const bgColor = {
      'not-administered': '#f3f4f6',
      'pending': '#fef3c7',
      'completed': '#d1fae5',
    }[status];

    const borderColor = {
      'not-administered': '#d1d5db',
      'pending': '#fcd34d',
      'completed': '#6ee7b7',
    }[status];

    return (
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '12px',
          background: bgColor,
          border: `2px solid ${borderColor}`,
          borderRadius: '8px',
          cursor: 'pointer',
          transition: 'all 0.2s',
        }}
      >
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggle}
          style={{ width: '20px', height: '20px', cursor: 'pointer' }}
        />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 'bold', fontSize: '14px', color: '#1f2937' }}>
            {vaccine.name}
          </div>
          <div style={{ fontSize: '12px', color: '#6b7280' }}>
            {vaccine.description}
          </div>
        </div>
        {vaccine.required && (
          <span style={{
            padding: '4px 8px',
            background: '#fcd34d',
            borderRadius: '4px',
            fontSize: '11px',
            fontWeight: 'bold',
            color: '#78350f',
          }}>
            Required
          </span>
        )}
      </label>
    );
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div>
            <h2 className="modal-title">💉 จัดการวัคซีน</h2>
            <p className="modal-subtitle">
              {pet.name} 🐾 • {pet.type === 'dog' ? '🐕 Dog' : '🐈 Cat'} • {new Date().getFullYear() - pet.birthYear} ปี
            </p>
          </div>
          <button onClick={onClose} className="modal-close-btn">
            <X size={24} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body modal-body-large" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
          {/* Error Message */}
          {error && (
            <div style={{
              padding: '12px',
              marginBottom: '16px',
              background: '#fee2e2',
              border: '1px solid #fca5a5',
              borderRadius: '8px',
              color: '#dc2626',
              fontSize: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          {/* Vaccine Date Section */}
          <div style={{
            marginBottom: '24px',
            padding: '16px',
            background: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: '8px',
            borderLeft: '4px solid #22c55e',
          }}>
            <h4 style={{ fontWeight: 'bold', marginBottom: '12px', color: '#166534' }}>
              📅 วันที่ฉีดวัคซีน
            </h4>
            <input
              type="text"
              placeholder="MM/YYYY (เช่น 09/2025)"
              value={vaccineData.date}
              onChange={handleDateChange}
              maxLength="7"
              style={{
                width: '100%',
                padding: '8px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px',
              }}
            />
            <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '6px' }}>
              รูปแบบ: MM/YYYY
            </p>
          </div>

          {/* Step 1: Record Vaccines */}
          {notAdministeredVaccines.length > 0 && (
            <div style={{
              marginBottom: '24px',
              paddingBottom: '16px',
              borderBottom: '3px solid #fcd34d',
            }}>
              <h3 style={{
                fontWeight: 'bold',
                marginBottom: '12px',
                color: '#78350f',
                fontSize: '16px',
              }}>
                📝 ขั้นตอนที่ 1: บันทึกวัคซีน
              </h3>
              <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '12px' }}>
                เลือกวัคซีนที่ยังไม่ได้ดำเนินการและคลิก "บันทึกวัคซีน"
              </p>
              <div style={{
                display: 'grid',
                gap: '8px',
                marginBottom: '12px',
              }}>
                {notAdministeredVaccines.map(vaccine => (
                  <VaccineCard
                    key={vaccine.code}
                    vaccine={vaccine}
                    status="not-administered"
                    isSelected={selectedNotAdministered[vaccine.code] || false}
                    onToggle={() => handleToggleNotAdministered(vaccine.code)}
                  />
                ))}
              </div>
              <button
                onClick={handleRecordVaccines}
                disabled={loading || selectedNotAdminCount === 0}
                style={{
                  width: '100%',
                  padding: '10px',
                  background: selectedNotAdminCount > 0 
                    ? 'linear-gradient(135deg, #f59e0b 0%, #f97316 100%)'
                    : '#d1d5db',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: selectedNotAdminCount > 0 ? 'pointer' : 'not-allowed',
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? '⏳ กำลังบันทึก...' : `📝 บันทึกวัคซีน (${selectedNotAdminCount})`}
              </button>
            </div>
          )}

          {/* Step 2: Confirm Vaccines */}
          {pendingVaccines.length > 0 && (
            <div style={{
              marginBottom: '24px',
              paddingBottom: '16px',
              borderBottom: '3px solid #86efac',
            }}>
              <h3 style={{
                fontWeight: 'bold',
                marginBottom: '12px',
                color: '#166534',
                fontSize: '16px',
              }}>
                ✅ ขั้นตอนที่ 2: ยืนยันวัคซีน
              </h3>
              <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '12px' }}>
                เลือกวัคซีนที่รอการยืนยันและคลิก "ยืนยันวัคซีน"
              </p>
              <div style={{
                display: 'grid',
                gap: '8px',
                marginBottom: '12px',
              }}>
                {pendingVaccines.map(vaccine => (
                  <VaccineCard
                    key={vaccine.code}
                    vaccine={vaccine}
                    status="pending"
                    isSelected={selectedPending[vaccine.code] || false}
                    onToggle={() => handleTogglePending(vaccine.code)}
                  />
                ))}
              </div>
              <button
                onClick={handleConfirmVaccines}
                disabled={loading || selectedPendingCount === 0}
                style={{
                  width: '100%',
                  padding: '10px',
                  background: selectedPendingCount > 0
                    ? 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)'
                    : '#d1d5db',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: selectedPendingCount > 0 ? 'pointer' : 'not-allowed',
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? '⏳ กำลังยืนยัน...' : `✅ ยืนยันวัคซีน (${selectedPendingCount})`}
              </button>
            </div>
          )}

          {/* Step 3: Completed Vaccines */}
          {completedVaccines.length > 0 && (
            <div style={{
              padding: '16px',
              background: '#d1fae5',
              border: '1px solid #6ee7b7',
              borderRadius: '8px',
              borderLeft: '4px solid #10b981',
            }}>
              <h3 style={{
                fontWeight: 'bold',
                marginBottom: '12px',
                color: '#166534',
                fontSize: '16px',
              }}>
                ✅ วัคซีนที่ยืนยันแล้ว ({completedVaccines.length}/7)
              </h3>
              <div style={{
                display: 'grid',
                gap: '8px',
              }}>
                {completedVaccines.map(vaccine => (
                  <div
                    key={vaccine.code}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '12px',
                      background: '#ffffff',
                      border: '1px solid #6ee7b7',
                      borderRadius: '6px',
                    }}
                  >
                    <CheckCircle size={20} style={{ color: '#10b981' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 'bold', fontSize: '14px', color: '#1f2937' }}>
                        {vaccine.name}
                      </div>
                      <div style={{ fontSize: '12px', color: '#6b7280' }}>
                        {vaccine.description}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Empty State */}
          {notAdministeredVaccines.length === 0 && pendingVaccines.length === 0 && completedVaccines.length === 0 && (
            <div style={{
              textAlign: 'center',
              padding: '40px 20px',
              color: '#6b7280',
            }}>
              <p style={{ fontSize: '14px' }}>ยังไม่มีข้อมูลวัคซีน</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button onClick={onClose} className="btn btn-secondary-large" disabled={loading}>
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
};

export default VaccineManagementModal;
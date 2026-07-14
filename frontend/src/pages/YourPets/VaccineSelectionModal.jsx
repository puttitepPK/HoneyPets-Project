import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './VaccineSelectionModal.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const VaccineSelectionModal = ({ isOpen, onClose, pet, onVaccinesSelected, selectedVaccines: preselectedVaccines = [] }) => {
  const [loading, setLoading] = useState(false);
  const [availableVaccines, setAvailableVaccines] = useState([]);
  const [receivedVaccines, setReceivedVaccines] = useState([]);
  const [receivedVaccinesList, setReceivedVaccinesList] = useState([]);
  const [selectedVaccines, setSelectedVaccines] = useState([]);
  const [error, setError] = useState('');

  const normalizeId = (value) => {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (value?._id) return normalizeId(value._id);
    if (typeof value.toString === 'function') return value.toString();
    return '';
  };

  // 🆕 Extract vaccine code from name (e.g., "Rabies (VA)" -> "VA")
  const extractCode = (name) => {
    const match = name?.match(/\(([^)]+)\)$/);
    return match ? match[1] : '';
  };

  // 🆕 Check if vaccine is already administered
  const isVaccineAdministered = (vaccine, petData) => {
    const vaccineId = normalizeId(vaccine._id);
    const code = extractCode(vaccine.name);

    // Method 1: Check in pet.vaccines array (administered vaccines)
    const administeredInArray = petData.vaccines?.some(v => 
      normalizeId(v.vaccineType) === vaccineId && v.administered === true
    );

    // Method 2: Check in adminVaccineInfo.confirmedVaccines by code
    const confirmedByAdmin = code && petData.adminVaccineInfo?.confirmedVaccines?.[code] === true;

    return administeredInArray || confirmedByAdmin;
  };

  // 🆕 Get vaccine status display
  const getVaccineStatusDisplay = (code, petData) => {
    const vaccineStatus = petData.vaccineStatusInfo?.[code];
    if (!vaccineStatus) return null;

    const status = vaccineStatus.status;
    const administeredAt = vaccineStatus.administeredAt;

    if (status === 'completed') {
      return {
        label: '✅ ยืนยันแล้ว',
        color: '#10b981',
        icon: '✓'
      };
    } else if (status === 'pending') {
      return {
        label: '⏳ รอดำเนินการ',
        color: '#f59e0b',
        icon: '⏳'
      };
    } else if (status === 'not-administered') {
      return {
        label: '⭕ ยังไม่ได้ดำเนินการ',
        color: '#e5e7eb',
        icon: '○',
        textColor: '#6b7280'
      };
    }
    return null;
  };

  useEffect(() => {
    if (isOpen && pet) {
      fetchVaccineData();
    }
  }, [isOpen, pet, preselectedVaccines]);

  const fetchVaccineData = async () => {
    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');

      // Get all available vaccines from VaccineType collection
      const vaccinesResponse = await axios.get(
        `${API_BASE_URL}/api/vaccines`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      const allVaccines = vaccinesResponse.data.data.vaccines || [];

      // Get fresh pet data with vaccines info
      const petResponse = await axios.get(
        `${API_BASE_URL}/api/pets/${pet._id}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      const freshPetData = petResponse.data.data.pet;

      console.log('🐾 Pet Data:', freshPetData);
      console.log('💉 Pet Vaccines:', freshPetData.vaccines);
      console.log('✅ Admin Confirmed:', freshPetData.adminVaccineInfo?.confirmedVaccines);

      // 🆕 Separate vaccines into received and available
      const received = [];
      const available = [];

      allVaccines.forEach(vaccine => {
        if (isVaccineAdministered(vaccine, freshPetData)) {
          received.push(vaccine);
        } else {
          available.push(vaccine);
        }
      });

      console.log('✅ Received Vaccines:', received.map(v => v.name));
      console.log('📋 Available Vaccines:', available.map(v => v.name));

      setReceivedVaccinesList(received);
      setAvailableVaccines(available);

      // Set received vaccine IDs for quick lookup
      const receivedIds = received.map(v => normalizeId(v._id));
      setReceivedVaccines(receivedIds);

      // Initialize selected vaccines (only from available ones)
      const initialIds = (preselectedVaccines || [])
        .map(item => normalizeId(typeof item === 'object' ? item._id || item : item))
        .filter(Boolean)
        .filter(id => !receivedIds.includes(id)); // 🆕 Exclude received vaccines

      setSelectedVaccines(initialIds);

    } catch (error) {
      console.error('Error fetching vaccine data:', error);
      setError('ไม่สามารถโหลดข้อมูลวัคซีนได้');
    } finally {
      setLoading(false);
    }
  };

  const handleVaccineToggle = (vaccineId) => {
    const normalizedId = normalizeId(vaccineId);
    if (!normalizedId) return;

    // 🆕 Prevent selecting received vaccines
    if (receivedVaccines.includes(normalizedId)) {
      return;
    }

    setSelectedVaccines(prev => {
      if (prev.includes(normalizedId)) {
        return prev.filter(id => id !== normalizedId);
      }
      return [...prev, normalizedId];
    });
  };

  const calculateVaccinePrice = () => selectedVaccines.length * 200;

  const REQUIRED_CODES = ['VA', 'VB'];

  const isRequiredVaccine = (vaccine) => {
    const code = extractCode(vaccine.name);
    return REQUIRED_CODES.includes(code);
  };

  const requiredVaccines = availableVaccines.filter(isRequiredVaccine);
  const optionalVaccines = availableVaccines.filter(v => !isRequiredVaccine(v));
  const receivedRequiredVaccines = receivedVaccinesList.filter(isRequiredVaccine);
  const receivedOptionalVaccines = receivedVaccinesList.filter(v => !isRequiredVaccine(v));

  const handleConfirm = () => {
    const selectedVaccineData = availableVaccines.filter(v =>
      selectedVaccines.includes(normalizeId(v._id))
    );

    onVaccinesSelected({
      vaccines: selectedVaccineData,
      totalPrice: calculateVaccinePrice()
    });

    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="vaccine-modal-overlay" onClick={onClose}>
      <div className="vaccine-modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="vaccine-modal-header">
          <h2>💉 เลือกวัคซีนเพิ่มเติม</h2>
          <p className="vaccine-modal-subtitle">
            {pet?.name} - {pet?.type === 'dog' ? '🐕' : '🐈'}
          </p>
          <button className="vaccine-modal-close" onClick={onClose}>✕</button>
        </div>

        {error && (
          <div className="vaccine-alert alert-error">
            <span>⚠️</span> {error}
          </div>
        )}

        <div className="vaccine-modal-body">
          {loading ? (
            <div className="vaccine-loading">
              <div className="spinner-small"></div>
              <p>กำลังโหลด...</p>
            </div>
          ) : availableVaccines.length === 0 && receivedVaccinesList.length === 0 ? (
            <div className="vaccine-empty-state">
              <p className="vaccine-empty-icon">✓</p>
              <p className="vaccine-empty-title">ไม่มีข้อมูลวัคซีน</p>
              <p className="vaccine-empty-text">กรุณาติดต่อเจ้าหน้าที่</p>
            </div>
          ) : availableVaccines.length === 0 && receivedVaccinesList.length > 0 ? (
            <div className="vaccine-empty-state">
              <p className="vaccine-empty-icon">🎉</p>
              <p className="vaccine-empty-title">สัตว์เลี้ยงของคุณได้รับวัคซีนครบแล้ว!</p>
              <p className="vaccine-empty-text">ไม่มีวัคซีนที่ต้องฉีดเพิ่มเติม</p>
            </div>
          ) : (
            <>
              {availableVaccines.length > 0 && (
                <>
                  <div className="vaccine-required-banner">
                    <span>🔴 วัคซีนบังคับ</span>
                    <p>Rabies (VA) และ DHPP/DHPPV (VB) จำเป็นต้องได้รับก่อนฝากสัตว์</p>
                  </div>

                  {requiredVaccines.length > 0 && (
                    <div className="vaccine-section available required">
                      <h3 className="vaccine-section-title required-title">
                        วัคซีนบังคับ
                        <span className="vaccine-count">{requiredVaccines.length}</span>
                      </h3>

                      <div className="vaccine-list">
                        {requiredVaccines.map(vaccine => {
                          const normalizedId = normalizeId(vaccine._id);
                          return (
                            <label key={normalizedId} className="vaccine-item required">
                              <input
                                type="checkbox"
                                checked={selectedVaccines.includes(normalizedId)}
                                onChange={() => handleVaccineToggle(normalizedId)}
                                className="vaccine-checkbox"
                              />
                              <div className="vaccine-item-content">
                                <span className="vaccine-name">{vaccine.name}</span>
                                <span className="vaccine-chip">Required</span>
                                {vaccine.description && (
                                  <p className="vaccine-description">{vaccine.description}</p>
                                )}
                              </div>
                              <span className="vaccine-price">฿{vaccine.price}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {optionalVaccines.length > 0 && (
                    <div className="vaccine-section available">
                      <h3 className="vaccine-section-title">
                        วัคซีนเพิ่มเติม (แนะนำ)
                        <span className="vaccine-count">{optionalVaccines.length}</span>
                      </h3>

                      <div className="vaccine-list">
                        {optionalVaccines.map(vaccine => {
                          const normalizedId = normalizeId(vaccine._id);
                          return (
                            <label key={normalizedId} className="vaccine-item">
                              <input
                                type="checkbox"
                                checked={selectedVaccines.includes(normalizedId)}
                                onChange={() => handleVaccineToggle(normalizedId)}
                                className="vaccine-checkbox"
                              />
                              <div className="vaccine-item-content">
                                <span className="vaccine-name">{vaccine.name}</span>
                                {vaccine.description && (
                                  <p className="vaccine-description">{vaccine.description}</p>
                                )}
                              </div>
                              <span className="vaccine-price">฿{vaccine.price}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              {receivedVaccinesList.length > 0 && (
                <div className="vaccine-section received">
                  <h3 className="vaccine-section-title received-title">
                    ✓ วัคซีนที่ได้รับแล้ว
                    <span className="vaccine-count received-count">{receivedVaccinesList.length}</span>
                  </h3>

                  {receivedRequiredVaccines.length > 0 && (
                    <div className="vaccine-subsection">
                      <h4 className="vaccine-subsection-title">วัคซีนบังคับ</h4>
                      <div className="vaccine-list">
                        {receivedRequiredVaccines.map(vaccine => {
                          const normalizedId = normalizeId(vaccine._id);
                          const code = extractCode(vaccine.name);
                          const statusDisplay = getVaccineStatusDisplay(code, pet);
                          return (
                            <div key={normalizedId} className="vaccine-item received disabled">
                              <div className="vaccine-checkbox-disabled">✓</div>
                              <div className="vaccine-item-content">
                                <span className="vaccine-name">{vaccine.name}</span>
                                {statusDisplay ? (
                                  <span 
                                    className="vaccine-chip status-chip"
                                    style={{ 
                                      backgroundColor: statusDisplay.color,
                                      color: statusDisplay.textColor || '#fff'
                                    }}
                                  >
                                    {statusDisplay.label}
                                  </span>
                                ) : (
                                  <span className="vaccine-chip received-chip">ได้รับแล้ว</span>
                                )}
                                {vaccine.description && (
                                  <p className="vaccine-description">{vaccine.description}</p>
                                )}
                              </div>
                              <span className="vaccine-price">฿{vaccine.price}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {receivedOptionalVaccines.length > 0 && (
                    <div className="vaccine-subsection">
                      <h4 className="vaccine-subsection-title">วัคซีนเพิ่มเติม</h4>
                      <div className="vaccine-list">
                        {receivedOptionalVaccines.map(vaccine => {
                          const normalizedId = normalizeId(vaccine._id);
                          const code = extractCode(vaccine.name);
                          const statusDisplay = getVaccineStatusDisplay(code, pet);
                          return (
                            <div key={normalizedId} className="vaccine-item received disabled">
                              <div className="vaccine-checkbox-disabled">✓</div>
                              <div className="vaccine-item-content">
                                <span className="vaccine-name">{vaccine.name}</span>
                                {statusDisplay ? (
                                  <span 
                                    className="vaccine-chip status-chip"
                                    style={{ 
                                      backgroundColor: statusDisplay.color,
                                      color: statusDisplay.textColor || '#fff'
                                    }}
                                  >
                                    {statusDisplay.label}
                                  </span>
                                ) : (
                                  <span className="vaccine-chip received-chip">ได้รับแล้ว</span>
                                )}
                                {vaccine.description && (
                                  <p className="vaccine-description">{vaccine.description}</p>
                                )}
                              </div>
                              <span className="vaccine-price">฿{vaccine.price}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {selectedVaccines.length > 0 && (
                <div className="vaccine-price-summary">
                  <div className="vaccine-price-row">
                    <span>วัคซีนที่เลือก:</span>
                    <span>{selectedVaccines.length} ชนิด</span>
                  </div>
                  <div className="vaccine-price-row">
                    <span>ราคาต่อหน่วย:</span>
                    <span>฿200/ชนิด</span>
                  </div>
                  <div className="vaccine-price-row total">
                    <span>ราคารวม:</span>
                    <span>฿{calculateVaccinePrice().toLocaleString('th-TH')}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="vaccine-modal-footer">
          <button
            className="vaccine-btn-cancel"
            onClick={onClose}
            disabled={loading}
          >
            ยกเลิก
          </button>
          <button
            className="vaccine-btn-confirm"
            onClick={handleConfirm}
            disabled={loading}
          >
            {selectedVaccines.length > 0
              ? `✓ ยืนยัน (฿${calculateVaccinePrice().toLocaleString('th-TH')})`
              : '✓ ข้ามขั้นตอนนี้'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default VaccineSelectionModal;
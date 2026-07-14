import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import AvailabilityCalendar from './AvailabilityCalendar';
import AddOnServicesSelector from './AddOnServicesSelector';
import './BookingModal.css';
import VaccineSelectionModal from './VaccineSelectionModal';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';


const ZONE_PRICING = {
  'Cat Zone': { daily: 300, weekly: 1800 },
  'Small Dog Zone': { daily: 350, weekly: 2100 },
  'Large Dog Zone': { daily: 450, weekly: 2700 }
};

const SERVICE_PRICING = {
  Bath: 150,
  Grooming: 300,
};

const VACCINE_PRICE_PER_ITEM = 200;

const BookingModal = ({ isOpen, onClose, pet, onBookingSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [zones, setZones] = useState([]);
  const [zonesLoading, setZonesLoading] = useState(true);
  const [vaccineModalPending, setVaccineModalPending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [showVaccineModal, setShowVaccineModal] = useState(false);
  const [selectedVaccines, setSelectedVaccines] = useState([]);
  const [vaccinePriceTotal, setVaccinePriceTotal] = useState(0);
  const [selectedAddonServices, setSelectedAddonServices] = useState([]);
  const [addonServicesPrice, setAddonServicesPrice] = useState(0);
  const [userPromotions, setUserPromotions] = useState([]);
  const [selectedPromotion, setSelectedPromotion] = useState(null);
  const [promotionDiscount, setPromotionDiscount] = useState(0);


  const [formData, setFormData] = useState({
    checkInDate: '',
    checkInTime: '09:00',
    checkOutDate: '',
    checkOutTime: '09:00',
    services: pet?.status === 'approved_with_vaccine_required' ? ['Vaccination'] : [],
    specialRequests: '',
  });

  const [pricing, setPricing] = useState({
    basePrice: 0,
    additionalPrice: 0,
    vaccinePrice: 0,
    addonPrice: 0,
    totalPrice: 0,
    zoneName: '',
    dailyRate: 0,
    calendarDays: 0,
  });

  useEffect(() => {
    if (isOpen) {
      fetchZones();
      fetchUserPromotions();
    }
  }, [isOpen]);
  


  useEffect(() => {
    if (pet?.status === 'approved_with_vaccine_required') {
      setFormData(prev => {
        if (prev.services.includes('Vaccination')) {
          return prev;
        }
        return { ...prev, services: [...prev.services, 'Vaccination'] };
      });
      if (selectedVaccines.length === 0) {
        setVaccineModalPending(true);
      }
    }
  }, [pet, selectedVaccines.length]);

  useEffect(() => {
    if (isOpen && vaccineModalPending) {
      setShowVaccineModal(true);
      setVaccineModalPending(false);
    }
  }, [isOpen, vaccineModalPending]);

  useEffect(() => {
    calculatePricing();
  }, [formData.checkInDate, formData.checkOutDate, formData.services, zones, vaccinePriceTotal, addonServicesPrice, selectedPromotion]);

  const fetchZones = async () => {
    try {
      setZonesLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/zones/available`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data.success) {
        const allZones = response.data.data.zones;
        
        // Filter zones by pet type AND weight (for dogs)
        const filteredZones = allZones.filter(zone => {
          // Check pet type
          if (!zone.petTypes || !zone.petTypes.includes(pet?.type)) {
            return false;
          }
          
          // For dogs, also check weight
          if (pet?.type === 'dog' && pet?.weight) {
            const petWeight = pet.weight;
            // Small Dog Zone: ≤15 kg, Large Dog Zone: >15 kg
            if (zone.zoneName === 'Small Dog Zone' && petWeight > 15) {
              return false;
            }
            if (zone.zoneName === 'Large Dog Zone' && petWeight <= 15) {
              return false;
            }
          }
          
          return true;
        });
        
        setZones(filteredZones);

        if (filteredZones.length > 0 && formData.checkInDate && formData.checkOutDate) {
          calculatePricing(filteredZones);
        }
      }
    } catch (error) {
      console.error('Error fetching zones:', error);
      setError('ไม่สามารถโหลดข้อมูลโซนได้');
    } finally {
      setZonesLoading(false);
    }
  };

  const fetchUserPromotions = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/promotions/user/available`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        setUserPromotions(response.data.data.promotions);
      } else {
        console.warn('Failed to fetch promotions:', response.data.message);
      }
    } catch (error) {
      console.error('Error fetching promotions:', error);
      // Don't show error to user if promotions fail to load
    }
  };

  const handlePromotionSelect = (promotionId) => {
    const promotion = userPromotions.find(p => p._id === promotionId);
    setSelectedPromotion(promotion);

    // Recalculate pricing with the new promotion
    calculatePricing();
  };

  const calculatePricing = (zonesOverride, vaccinePriceOverride) => {
    if (!formData.checkInDate || !formData.checkOutDate) {
      setPricing({
        basePrice: 0,
        additionalPrice: 0,
        vaccinePrice: 0,
        addonPrice: 0,
        totalPrice: 0,
        zoneName: '',
        dailyRate: 0,
        calendarDays: 0,
      });
      return;
    }

    // Use consistent date calculation method (matches backend logic)
    const checkInDateOnly = new Date(formData.checkInDate + 'T00:00:00.000Z');
    const checkOutDateOnly = new Date(formData.checkOutDate + 'T00:00:00.000Z');
    const millisecondsPerDay = 1000 * 60 * 60 * 24;
    const calendarDays = Math.floor((checkOutDateOnly - checkInDateOnly) / millisecondsPerDay) + 1;

    if (calendarDays <= 0) {
      setError('วันที่ไม่ถูกต้อง');
      return;
    }

    const effectiveZones = zonesOverride || zones;
    const referenceZone = effectiveZones.length > 0 ? effectiveZones[0] : null;
    if (!referenceZone) {
      setPricing({
        basePrice: 0,
        additionalPrice: 0,
        vaccinePrice: 0,
        addonPrice: 0,
        totalPrice: 0,
        zoneName: '',
        dailyRate: 0,
        calendarDays: 0,
      });
      setError('ไม่มีโซนที่พร้อมใช้งานสำหรับสัตว์เลี้ยงประเภทนี้');
      return;
    }

    const zoneName = referenceZone.zoneName;
    const zonePricing = ZONE_PRICING[zoneName] || {
      daily: referenceZone.dailyRate || (pet?.type === 'dog' ? 350 : 300),
    };

    const basePrice = calendarDays * (zonePricing.daily || referenceZone.dailyRate || 300);

    let additionalPrice = 0;
    formData.services.forEach(service => {
      if (SERVICE_PRICING[service]) {
        additionalPrice += SERVICE_PRICING[service];
      }
    });

    const vaccinePrice = vaccinePriceOverride ?? vaccinePriceTotal;
    const addonPrice = addonServicesPrice;
    const subtotal = basePrice + additionalPrice + vaccinePrice + addonPrice;

    // Calculate promotion discount
    let discountAmount = 0;
    if (selectedPromotion) {
      discountAmount = Math.round((subtotal * selectedPromotion.discountPercentage) / 100);
    }
    setPromotionDiscount(discountAmount);

    const totalPrice = Math.max(0, subtotal - discountAmount);

    setPricing({
      basePrice,
      additionalPrice,
      vaccinePrice,
      addonPrice,
      totalPrice,
      zoneName,
      dailyRate: zonePricing.daily || referenceZone.dailyRate || 300,
      calendarDays,
    });
    setError('');
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCalendarDateSelect = ({ checkInDate, checkOutDate }) => {
    setFormData(prev => ({
      ...prev,
      checkInDate: checkInDate,
      checkOutDate: checkOutDate,
    }));
  };

  const handleServiceChange = (service) => {
    if (service === 'Vaccination') {
      if (pet?.status === 'approved_with_vaccine_required') {
        setShowVaccineModal(true);
        return;
      }

      if (!formData.services.includes(service)) {
        setShowVaccineModal(true);
        return;
      }

      setSelectedVaccines([]);
      setVaccinePriceTotal(0);
      calculatePricing(undefined, 0);
    }

    setFormData(prev => {
      const services = prev.services.includes(service)
        ? prev.services.filter(s => s !== service)
        : [...prev.services, service];
      return { ...prev, services };
    });
  };

  const handleVaccinesSelected = ({ vaccines, totalPrice }) => {
    setShowVaccineModal(false);
    setSelectedVaccines(vaccines);
    setVaccinePriceTotal(totalPrice);
    setFormData(prev => {
      if (prev.services.includes('Vaccination')) {
        return prev;
      }
      return { ...prev, services: [...prev.services, 'Vaccination'] };
    });
    calculatePricing(undefined, totalPrice);
  };

  const handleAddonServicesChange = (services) => {
    setSelectedAddonServices(services);
    const totalPrice = services.reduce((sum, service) => sum + (service.price || 0), 0);
    setAddonServicesPrice(totalPrice);
  };

  const validateBusinessHours = (time) => {
    const [hours, minutes] = time.split(':').map(Number);
    const timeInMinutes = hours * 60 + minutes;
    const startTime = 9 * 60;
    const endTime = 21 * 60;

    return timeInMinutes >= startTime && timeInMinutes <= endTime;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.checkInDate || !formData.checkOutDate || !formData.checkInTime || !formData.checkOutTime) {
      setError('กรุณากรอกข้อมูลให้ครบถ้วน');
      return;
    }

    if (!validateBusinessHours(formData.checkInTime)) {
      setError('Check-in time must be between 09:00 - 21:00');
      return;
    }

    if (!validateBusinessHours(formData.checkOutTime)) {
      setError('Check-out time must be between 09:00 - 21:00');
      return;
    }

    const checkInDateTime = new Date(`${formData.checkInDate}T${formData.checkInTime}:00`);
    const checkOutDateTime = new Date(`${formData.checkOutDate}T${formData.checkOutTime}:00`);

    if (Number.isNaN(checkInDateTime.getTime()) || Number.isNaN(checkOutDateTime.getTime())) {
      setError('รูปแบบวันที่หรือเวลาไม่ถูกต้อง');
      return;
    }

    if (checkInDateTime >= checkOutDateTime) {
      setError('เวลาออกต้องช้ากว่าเวลาเข้า');
      return;
    }

    if (formData.services.includes('Vaccination') && selectedVaccines.length === 0) {
      setError('กรุณาเลือกวัคซีนที่ต้องการ');
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_BASE_URL}/api/bookings`,
        {
          petId: pet._id,
          checkInDate: formData.checkInDate,
          checkInTime: formData.checkInTime,
          checkOutDate: formData.checkOutDate,
          checkOutTime: formData.checkOutTime,
          services: formData.services,
          specialRequests: formData.specialRequests,
          channel: 'online',
          calendarDays: pricing.calendarDays,
          additionalVaccines: selectedVaccines.map(vaccine => ({
            vaccineType: vaccine._id,
            name: vaccine.name,
            price: vaccine.price ?? VACCINE_PRICE_PER_ITEM,
          })),
          additionalServices: selectedAddonServices.map(service => ({
            serviceId: service._id,
            name: service.name,
            price: service.price,
          })),
          promotionId: selectedPromotion?._id || null,
          promotionDiscount: promotionDiscount,
          finalPrice: pricing.totalPrice,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.success) {
        setSuccess('การจองสำเร็จ! รอการอนุมัติจากเจ้าหน้าที่');
        setTimeout(() => {
          onBookingSuccess(response.data.data.booking);
          onClose();
        }, 2000);
      }
    } catch (error) {
      console.error('Error creating booking:', error);
      if (error.response?.status === 409) {
        setError(error.response.data?.message || 'สัตว์เลี้ยงตัวนี้มีการจองที่ใช้งานอยู่แล้ว');
      } else if (error.response?.data?.message) {
        setError(error.response.data.message);
      } else {
        setError('เกิดข้อผิดพลาดในการจอง กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="booking-modal-overlay" onClick={onClose}>
      <div className="booking-modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="booking-modal-header">
          <h2>📅 จองการฝากสัตว์เลี้ยง - {pet?.name}</h2>
          <button className="booking-modal-close" onClick={onClose}>✕</button>
        </div>

        {error && (
          <div className="booking-alert booking-alert-error">
            <span>⚠️</span> {error}
          </div>
        )}

        {success && (
          <div className="booking-alert booking-alert-success">
            <span>✓</span> {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="booking-form">
          <VaccineSelectionModal
            isOpen={showVaccineModal}
            onClose={() => setShowVaccineModal(false)}
            pet={pet}
            onVaccinesSelected={handleVaccinesSelected}
            selectedVaccines={selectedVaccines}
          />
          <div className="booking-form-body">
            {/* Pet Info */}
            <div className="booking-form-section">
              <h3>สัตว์เลี้ยงของคุณ</h3>
              <div className="booking-pet-info">
                {pet?.petImage ? (
                  <img src={pet.petImage} alt={pet?.name} className="booking-pet-image" />
                ) : (
                  <div className="booking-pet-image-placeholder">
                    {pet?.type === 'dog' ? '🐕' : '🐈'}
                  </div>
                )}
                <div className="booking-pet-details">
                  <p><strong>{pet?.name}</strong></p>
                  <p>พันธุ์: {pet?.species || 'ไม่ระบุ'}</p>
                  <p>น้ำหนัก: {pet?.weight} กก.</p>
                  {pet?.status === 'approved_with_vaccine_required' && (
                    <p className="booking-vaccine-required">⚠️ ต้องฉีดวัคซีนที่ร้าน</p>
                  )}
                </div>
              </div>
            </div>

            {/* Zone Information - Informational Only */}
            <div className="booking-form-section">
              <label className="booking-form-label">ข้อมูลโซน</label>
              <p className="booking-info-text">
                ระบบจะค้นหาโซนที่เหมาะสมสำหรับ {pet?.type === 'dog' ? 'สุนัข' : 'แมว'} ของคุณโดยอัตโนมัติ
              </p>
              {zonesLoading ? (
                <p className="booking-loading">กำลังโหลดข้อมูลโซน...</p>
              ) : (
                <div className="booking-zones-info">
                  {zones.length > 0 ? (
                    <>
                      <p className="booking-zones-available">✓ มีโซนพร้อมใช้งาน:</p>
                      {zones.map(zone => (
                        <div key={zone._id} className="booking-zone-info-item">
                          <strong>{zone.zoneName}</strong> - {zone.occupied}/{zone.capacity} ที่
                        </div>
                      ))}
                    </>
                  ) : (
                    <p className="booking-no-zones">ไม่มีโซนที่พร้อมใช้งานสำหรับสัตว์เลี้ยงประเภทนี้</p>
                  )}
                </div>
              )}
            </div>

            {/* Date Selection with Calendar */}
            <div className="booking-form-section">
              <div className="booking-date-header">
                <label className="booking-form-label">เลือกวันที่ (ใช้ปฏิทินเท่านั้น)</label>
              </div>

              {pet?.type && (
                <AvailabilityCalendar
                  petType={pet.type}
                  onDateSelect={handleCalendarDateSelect}
                />
              )}

              {/* Date inputs removed - calendar selection is mandatory */}
              {formData.checkInDate && formData.checkOutDate && (
                <div className="booking-form-row" style={{ marginTop: '10px', fontSize: '0.9em', color: '#666' }}>
                  <div style={{ textAlign: 'center', width: '100%' }}>
                    ✅ วันเข้า: {new Date(formData.checkInDate).toLocaleDateString('th-TH')} | วันออก: {new Date(formData.checkOutDate).toLocaleDateString('th-TH')}
                  </div>
                </div>
              )}
            </div>

            <div className="booking-form-section">
              <h3>⏰ เลือกเวลา</h3>
              <div className="booking-form-row">
                <div className="booking-form-group">
                  <label className="booking-form-label">
                    เวลาเข้า <span className="required">*</span>
                  </label>
                  <input
                    type="time"
                    name="checkInTime"
                    value={formData.checkInTime}
                    onChange={handleInputChange}
                    min="09:00"
                    max="21:00"
                    required
                  />
                  <span className="form-hint">เวลาให้บริการ: 09:00 - 21:00</span>
                </div>
                <div className="booking-form-group">
                  <label className="booking-form-label">
                    เวลาออก <span className="required">*</span>
                  </label>
                  <input
                    type="time"
                    name="checkOutTime"
                    value={formData.checkOutTime}
                    onChange={handleInputChange}
                    min="09:00"
                    max="21:00"
                    required
                  />
                  <span className="form-hint">เวลาให้บริการ: 09:00 - 21:00</span>
                </div>
              </div>
            </div>

            {/* Add-On Services Section */}
            <AddOnServicesSelector 
              petType={pet?.type}
              selectedServices={selectedAddonServices}
              onServiceChange={handleAddonServicesChange}
              loading={loading}
            />

            {/* Traditional Services Section */}
            <div className="booking-form-section">
              <label className="booking-form-label">บริการวัคซีน</label>
              <div className="booking-services-grid">

                <div className={`booking-service-checkbox${pet?.status === 'approved_with_vaccine_required' ? ' required' : ''}`}>
                  <label className="vaccine-service-label">
                    <input
                      type="checkbox"
                      checked={formData.services.includes('Vaccination')}
                      onChange={() => handleServiceChange('Vaccination')}
                      disabled={pet?.status === 'approved_with_vaccine_required'}
                    />
                    <span>
                      💉 วัคซีนเพิ่มเติม
                      {pet?.status === 'approved_with_vaccine_required' && ' - บังคับ'}
                      {selectedVaccines.length > 0 && (
                        <span className="vaccine-badge">{selectedVaccines.length} ชนิด</span>
                      )}
                      {pricing.vaccinePrice > 0 && (
                        <span className="vaccine-price-chip">฿{pricing.vaccinePrice.toLocaleString()}</span>
                      )}
                    </span>
                  </label>
                  <button
                    type="button"
                    className="booking-vaccine-manage-btn"
                    onClick={() => setShowVaccineModal(true)}
                  >
                    {formData.services.includes('Vaccination') ? 'จัดการวัคซีน' : 'เลือกวัคซีน'}
                  </button>
                </div>
              </div>
            </div>

            {selectedVaccines.length > 0 && (
              <div className="booking-selected-vaccines">
                <h4>วัคซีนที่เลือก</h4>
                <div className="vaccine-tags">
                  {selectedVaccines.map(vaccine => (
                    <span key={vaccine._id} className="vaccine-tag">
                      {vaccine.name}
                      <span className="vaccine-tag-price">฿{(vaccine.price ?? VACCINE_PRICE_PER_ITEM).toLocaleString()}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="booking-form-section">
              <label className="booking-form-label">ความต้องการพิเศษ</label>
              <textarea
                name="specialRequests"
                value={formData.specialRequests}
                onChange={handleInputChange}
                placeholder="เช่น ต้องการอาหารพิเศษ หรือมีความต้องการพิเศษ"
                rows="3"
              />
            </div>

            {/* Promotion Selection Section */}
            <div className="booking-form-section">
              <label className="booking-form-label">โปรโมชั่นที่ใช้ได้</label>
              {userPromotions.length > 0 ? (
                <select
                  value={selectedPromotion?._id || ''}
                  onChange={(e) => handlePromotionSelect(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '14px',
                    backgroundColor: '#fff'
                  }}
                >
                  <option value="">ไม่ใช้โปรโมชั่น</option>
                  {userPromotions.map((promo) => (
                    <option key={promo._id} value={promo._id}>
                      {promo.name} ({promo.discountPercentage}% OFF)
                    </option>
                  ))}
                </select>
              ) : (
                <div style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px',
                  backgroundColor: '#f9f9f9',
                  color: '#666',
                  textAlign: 'center'
                }}>
                  ไม่มีโปรโมชั่นที่ใช้ได้ในขณะนี้
                </div>
              )}

              {selectedPromotion && (
                <div style={{
                  marginTop: '8px',
                  padding: '8px',
                  backgroundColor: '#f0fdf4',
                  border: '1px solid #16a34a',
                  borderRadius: '4px',
                  fontSize: '12px',
                  color: '#166534'
                }}>
                  <strong>{selectedPromotion.name}</strong><br />
                  ส่วนลด {selectedPromotion.discountPercentage}% • หมดเขตวันที่ {new Date(selectedPromotion.expirationDate).toLocaleDateString('th-TH')}
                </div>
              )}
            </div>

            <div className="booking-pricing-section">
              <h3>สรุปการจอง</h3>
              <div className="booking-pricing-table">
                <div className="booking-pricing-row">
                  <span>โซน:</span>
                  <span>{pricing.zoneName || '-'}</span>
                </div>
                {pricing.zoneName && (
                  <>
                    <div className="booking-pricing-row">
                      <span>อัตรารายวัน:</span>
                      <span>฿{pricing.dailyRate.toLocaleString()}</span>
                    </div>
                    <div className="booking-pricing-row">
                      <span>จำนวนวันตามปฏิทิน:</span>
                      <span>{pricing.calendarDays}</span>
                    </div>
                  </>
                )}
                <div className="booking-pricing-row">
                  <span>ค่าพักแรม:</span>
                  <span>฿{pricing.basePrice.toLocaleString()}</span>
                </div>
                {pricing.additionalPrice > 0 && (
                  <div className="booking-pricing-row">
                    <span>บริการเพิ่มเติม:</span>
                    <span>฿{pricing.additionalPrice.toLocaleString()}</span>
                  </div>
                )}
                {pricing.addonPrice > 0 && (
                  <div className="booking-pricing-row addon-row">
                    <span>บริการเสริม ({selectedAddonServices.length} รายการ):</span>
                    <span>฿{pricing.addonPrice.toLocaleString()}</span>
                  </div>
                )}
                {pricing.vaccinePrice > 0 && (
                  <div className="booking-pricing-row vaccine-row">
                    <span>วัคซีนเพิ่มเติม ({selectedVaccines.length} ชนิด):</span>
                    <span>฿{pricing.vaccinePrice.toLocaleString()}</span>
                  </div>
                )}
                {selectedPromotion && promotionDiscount > 0 && (
                  <div className="booking-pricing-row discount-row">
                    <span>ส่วนลด ({selectedPromotion.discountPercentage}%):</span>
                    <span style={{ color: '#16a34a', fontWeight: 'bold' }}>-฿{promotionDiscount.toLocaleString()}</span>
                  </div>
                )}
                <div className="booking-pricing-row total">
                  <span>ราคารวม:</span>
                  <span>฿{pricing.totalPrice.toLocaleString()}</span>
                </div>

              </div>
            </div>
          </div>

          <div className="booking-policy-warning">
            <div className="policy-warning-box">
              <h4>📋 นโยบายการยกเลิกการจอง</h4>
              <ul className="policy-list">
                <li><strong>10-14 วันก่อนการจอง:</strong> คืนเงินเต็มจำนวน (100%)</li>
                <li><strong>4-9 วันก่อนการจอง:</strong> คืนเงิน 50%</li>
                <li><strong>น้อยกว่า 4 วัน:</strong> ไม่มีการคืนเงิน</li>
                <li><strong>⚠️ สำคัญ:</strong> หลังจากยืนยันการจอง ไม่สามารถเปลี่ยนวันที่ได้ กรุณาพิจารณาให้ดี</li>
              </ul>
            </div>
          </div>

          <div className="booking-modal-footer">
            <button
              type="button"
              className="booking-btn-cancel"
              onClick={onClose}
              disabled={loading}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="booking-btn-submit"
              disabled={loading || !formData.checkInDate || !formData.checkOutDate}
            >
              {loading ? (
                <>
                  <span className="spinner"></span>
                  กำลังจอง...
                </>
              ) : (
                '✓ ยืนยันการจอง'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BookingModal;



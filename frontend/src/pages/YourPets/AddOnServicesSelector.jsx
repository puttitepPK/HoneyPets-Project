import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './AddOnServicesSelector.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const AddOnServicesSelector = ({ petType, selectedServices, onServiceChange, loading }) => {
  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (petType) {
      fetchAddonServices();
    }
  }, [petType]);

  const fetchAddonServices = async () => {
    try {
      setServicesLoading(true);
      setError('');
      const token = localStorage.getItem('token');
      
      const response = await axios.get(
        `${API_BASE_URL}/api/services/addon/list`,
        {
          params: { petType },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data.success) {
        setServices(response.data.data.services);
      }
    } catch (err) {
      console.error('Error fetching addon services:', err);
      setError('ไม่สามารถโหลดบริการเสริมได้');
    } finally {
      setServicesLoading(false);
    }
  };

  const handleServiceToggle = (service) => {
    const isSelected = selectedServices.some(s => s._id === service._id);
    
    if (isSelected) {
      onServiceChange(selectedServices.filter(s => s._id !== service._id));
    } else {
      onServiceChange([...selectedServices, service]);
    }
  };

  const isServiceSelected = (serviceId) => {
    return selectedServices.some(s => s._id === serviceId);
  };

  const getTotalAddonPrice = () => {
    return selectedServices.reduce((total, service) => total + (service.price || 0), 0);
  };

  return (
    <div className="addon-services-section">
      <h3>🎁 บริการเสริม (Add-on Services)</h3>
      
      {error && (
        <div className="addon-error-message">
          ⚠️ {error}
        </div>
      )}

      {servicesLoading ? (
        <div className="addon-loading">กำลังโหลดบริการเสริม...</div>
      ) : services.length === 0 ? (
        <div className="addon-empty">ไม่มีบริการเสริมที่พร้อมใช้งาน</div>
      ) : (
        <>
          <div className="addon-services-grid">
            {services.map((service) => (
              <div
                key={service._id}
                className={`addon-service-card ${isServiceSelected(service._id) ? 'selected' : ''}`}
                onClick={() => handleServiceToggle(service)}
              >
                <div className="addon-service-checkbox">
                  <input
                    type="checkbox"
                    checked={isServiceSelected(service._id)}
                    onChange={() => {}}
                    disabled={loading}
                  />
                </div>
                
                <div className="addon-service-content">
                  <h4 className="addon-service-name">{service.name}</h4>
                  <p className="addon-service-description">{service.description}</p>
                  <div className="addon-service-price">
                    <span className="price-label">ราคา:</span>
                    <span className="price-value">
                      ฿{(service.price || 0).toLocaleString('th-TH')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {selectedServices.length > 0 && (
            <div className="addon-services-summary">
              <div className="addon-summary-header">ที่เลือก ({selectedServices.length})</div>
              <div className="addon-selected-list">
                {selectedServices.map((service) => (
                  <div key={service._id} className="addon-selected-item">
                    <span className="addon-selected-name">{service.name}</span>
                    <span className="addon-selected-price">
                      ฿{(service.price || 0).toLocaleString('th-TH')}
                    </span>
                  </div>
                ))}
              </div>
              <div className="addon-total-price">
                <span>รวมบริการเสริม:</span>
                <span>฿{getTotalAddonPrice().toLocaleString('th-TH')}</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AddOnServicesSelector;
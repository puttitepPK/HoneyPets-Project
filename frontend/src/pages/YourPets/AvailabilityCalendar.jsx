import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './AvailabilityCalendar.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Helper function to format date as YYYY-MM-DD without timezone conversion
const formatDateAsLocal = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const AvailabilityCalendar = ({ petType, onDateSelect }) => {
  const [availability, setAvailability] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedStartDate, setSelectedStartDate] = useState(null);
  const [selectedEndDate, setSelectedEndDate] = useState(null);

  useEffect(() => {
    fetchMonthAvailability(currentMonth);
  }, [currentMonth, petType]);

  const fetchMonthAvailability = async (month) => {
    try {
      setLoading(true);
      const startDate = new Date(month.getFullYear(), month.getMonth(), 1);
      const endDate = new Date(month.getFullYear(), month.getMonth() + 1, 0);

      const token = localStorage.getItem('token');
      const startDateStr = formatDateAsLocal(startDate);
      const endDateStr = formatDateAsLocal(endDate);
      
      const response = await axios.get(
        `${API_BASE_URL}/api/zones/availability?startDate=${startDateStr}&endDate=${endDateStr}&petType=${petType}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data.success) {
        const availabilityData = {};
        response.data.data.zones.forEach(zone => {
          Object.keys(zone.availabilityMap).forEach(date => {
            if (!availabilityData[date]) {
              availabilityData[date] = {
                available: 0,
                total: 0,
                isAvailable: false,
              };
            }

            availabilityData[date].available += zone.availabilityMap[date].available;
            availabilityData[date].total += zone.capacity;
            availabilityData[date].isAvailable =
              availabilityData[date].isAvailable || zone.availabilityMap[date].isAvailable;
          });
        });

        setAvailability(availabilityData);
        setError('');
      }
    } catch (error) {
      console.error('Error fetching availability:', error);
      setError('ไม่สามารถโหลดข้อมูลความพร้อมได้');
    } finally {
      setLoading(false);
    }
  };

  const handleDateClick = (date) => {
    const today = new Date(new Date().setHours(0, 0, 0, 0));
    const maxInitialDate = new Date(today);
    maxInitialDate.setDate(maxInitialDate.getDate() + 13);

    // ถ้ายังไม่ได้เลือกวันเริ่มต้น
    if (!selectedStartDate) {
      // ตรวจสอบว่าวันที่เลือกต้องไม่เกิน 14 วันจากวันปัจจุบัน
      if (date <= maxInitialDate) {
        setSelectedStartDate(date);
        setSelectedEndDate(null);
      }
    } 
    // ถ้าเลือกวันเริ่มต้นแล้วและกำลังเลือกวันสิ้นสุด
    else if (!selectedEndDate && date > selectedStartDate) {
      // คำนวณวันสูงสุดที่สามารถจองได้ (14 วันจากวันที่เลือก)
      const maxEndDate = new Date(selectedStartDate);
      maxEndDate.setDate(maxEndDate.getDate() + 13);
      
      // อนุญาตให้เลือกได้ถ้าอยู่ในช่วง 14 วันจากวันเริ่มต้น
      if (date <= maxEndDate) {
        setSelectedEndDate(date);

        if (onDateSelect) {
          onDateSelect({
            checkInDate: formatDateAsLocal(selectedStartDate),
            checkOutDate: formatDateAsLocal(date),
          });
        }
      }
    } 
    // ถ้าต้องการเริ่มเลือกใหม่
    else {
      // ตรวจสอบว่าวันที่เลือกใหม่ต้องไม่เกิน 14 วันจากวันปัจจุบัน
      if (date <= maxInitialDate) {
        setSelectedStartDate(date);
        setSelectedEndDate(null);
      }
    }
  };

  const renderCalendar = () => {
    const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
    const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
    const days = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
      const dateString = formatDateAsLocal(date);
      const dayAvailability = availability[dateString] || { isAvailable: true, available: 0, total: 0 };

      const isSelected =
        (selectedStartDate && date.toDateString() === selectedStartDate.toDateString()) ||
        (selectedEndDate && date.toDateString() === selectedEndDate.toDateString());

      const isInRange =
        selectedStartDate &&
        selectedEndDate &&
        date > selectedStartDate &&
        date < selectedEndDate;

      const today = new Date(new Date().setHours(0, 0, 0, 0));
      const isPast = date < today;
      
      // คำนวณวันสูงสุดที่สามารถเลือกได้ (14 วันจากวันปัจจุบัน หากยังไม่ได้เลือกวันเริ่มต้น)
      const maxInitialDate = new Date(today);
      maxInitialDate.setDate(maxInitialDate.getDate() + 13);

      // คำนวณวันสูงสุดที่สามารถจองได้ (14 วันจากวันที่เลือก)
      const isBeyondBookingLimit = selectedStartDate
        ? (() => {
            const maxDate = new Date(selectedStartDate);
            maxDate.setDate(maxDate.getDate() + 13);
            return date > maxDate;
          })()
        : date > maxInitialDate;

      const classNames = [
        'calendar-day',
        isPast ? 'past' : '',
        !dayAvailability.isAvailable ? 'unavailable' : '',
        isSelected ? 'selected' : '',
        isInRange ? 'in-range' : '',
        isBeyondBookingLimit ? 'unavailable' : '',
      ]
        .filter(Boolean)
        .join(' ');

      days.push(
        <div key={day} className={classNames} onClick={() => !isPast && handleDateClick(date)}>
          <div className="day-number">{day}</div>
          {!isPast && (
            <div className="availability-indicator">
              {dayAvailability.available}/{dayAvailability.total || '?'}
            </div>
          )}
        </div>
      );
    }

    return days;
  };

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  return (
    <div className="availability-calendar">
      <div className="calendar-header">
        <button type="button" onClick={prevMonth} className="calendar-nav-btn">
          &lt;
        </button>
        <h3>
          {currentMonth.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}
        </h3>
        <button type="button" onClick={nextMonth} className="calendar-nav-btn">
          &gt;
        </button>
      </div>

      <div className="calendar-weekdays">
        <div>อา</div>
        <div>จ</div>
        <div>อ</div>
        <div>พ</div>
        <div>พฤ</div>
        <div>ศ</div>
        <div>ส</div>
      </div>

      <div className="calendar-days">
        {loading ? <div className="calendar-loading">กำลังโหลด...</div> : renderCalendar()}
      </div>

      <div className="calendar-legend">
        <div className="legend-item">
          <div className="legend-color available"></div>
          <span>ว่าง</span>
        </div>
        <div className="legend-item">
          <div className="legend-color unavailable"></div>
          <span>เต็ม</span>
        </div>
        <div className="legend-item">
          <div className="legend-color selected"></div>
          <span>วันที่เลือก</span>
        </div>
      </div>

      {error && <div className="calendar-error">{error}</div>}
    </div>
  );
};

export default AvailabilityCalendar;

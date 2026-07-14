import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useUser } from '../../contexts/UserContext';

const resolveZoneNameByWeight = (petType, weight) => {
  if (!petType || weight === undefined || weight === null) {
    return null;
  }
  const numericWeight = typeof weight === 'number' ? weight : parseFloat(weight);
  if (Number.isNaN(numericWeight)) {
    return null;
  }
  if (petType === 'cat') {
    return 'Cat Zone';
  }
  if (petType === 'dog') {
    return numericWeight >= 15 ? 'Large Dog Zone' : 'Small Dog Zone';
  }
  return null;
};

const CheckInOut = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get('type') || 'checkin';
  
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showModal, setShowModal] = useState(false);

  // Form data
  const [formData, setFormData] = useState({
    weight: '',
    notes: '',
    photos: [],
    vaccineDate: '',
    vaccineTypes: [],
  });
  const [overtimeFee, setOvertimeFee] = useState(0);
  const [extraCharges, setExtraCharges] = useState([]);
  const [showChargeModal, setShowChargeModal] = useState(false);
  const [chargeForm, setChargeForm] = useState({ reason: '', amount: '', note: '' });
  const chargePresets = useMemo(() => [
    { reason: 'Weight Adjustment Fee', amount: 150 },
    { reason: 'Late Check-In Fee', amount: 200 },
    { reason: 'Special Cleaning Service', amount: 250 },
    { reason: 'Medication Administration', amount: 120 },
    { reason: 'Damage Repair Fee', amount: 500 }
  ], []);

  const totalExtraChargeAmount = extraCharges.reduce((sum, charge) => {
    const value = typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount) || 0;
    return sum + value;
  }, 0);
  const parsedChargeAmount = typeof chargeForm.amount === 'number' ? chargeForm.amount : parseFloat(chargeForm.amount);
  const isChargeFormValid = Boolean(chargeForm.reason.trim()) && !Number.isNaN(parsedChargeAmount) && parsedChargeAmount > 0;
  const existingChargeSummary = useMemo(() => {
    if (!selectedBooking?.additionalCharges?.length) {
      return { total: 0, pending: 0, paid: 0 };
    }
    return selectedBooking.additionalCharges.reduce((acc, charge) => {
      const amount = typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount);
      if (Number.isNaN(amount) || charge.status === 'void') {
        return acc;
      }
      acc.total += amount;
      if (charge.status === 'pending') {
        acc.pending += amount;
      }
      if (charge.status === 'paid') {
        acc.paid += amount;
      }
      return acc;
    }, { total: 0, pending: 0, paid: 0 });
  }, [selectedBooking]);
  const projectedPendingTotal = existingChargeSummary.pending + totalExtraChargeAmount;

  useEffect(() => {
    fetchBookings();
  }, [activeTab]);

  useEffect(() => {
    if (!showModal) {
      setShowChargeModal(false);
      setChargeForm({ reason: '', amount: '', note: '' });
      setExtraCharges([]);
    }
  }, [showModal]);

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let status = '';
      let dateField = '';

      if (activeTab === 'checkin') {
        status = 'confirmed';
        dateField = `checkInDate=${today.toISOString()}`;
      } else {
        status = 'checked-in';
        dateField = `checkOutDate=${today.toISOString()}`;
      }

      const response = await axios.get(
        `${baseURL}/api/bookings?status=${status}&${dateField}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setBookings(response.data.data.bookings || []);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching bookings:', error);
      setLoading(false);
    }
  };

  const handleCheckIn = (booking) => {
    setSelectedBooking(booking);
    setFormData({
      weight: booking.pet?.weight || '',
      notes: '',
      photos: [],
      vaccineDate: '',
      vaccineTypes: [],
    });
    setExtraCharges([]);
    setChargeForm({ reason: '', amount: '', note: '' });
    setShowModal(true);
  };

  const handleCheckOut = (booking) => {
    setSelectedBooking(booking);
    setFormData({
      weight: booking.checkInWeight || booking.pet?.weight || '',
      notes: '',
      photos: [],
      vaccineDate: '',
      vaccineTypes: [],
    });
    setOvertimeFee(0);
    setShowModal(true);
  };

  const addExtraCharge = () => {
    const reason = chargeForm.reason.trim();
    const amountValue = typeof chargeForm.amount === 'number' ? chargeForm.amount : parseFloat(chargeForm.amount);
    if (!reason || Number.isNaN(amountValue) || amountValue <= 0) {
      alert('Please provide a valid reason and amount for the extra charge');
      return;
    }
    const noteValue = chargeForm.note ? chargeForm.note.trim() : '';
    setExtraCharges(prev => [...prev, { reason, amount: amountValue, note: noteValue }]);
    setChargeForm({ reason: '', amount: '', note: '' });
    setShowChargeModal(false);
  };

  const removeExtraCharge = (index) => {
    setExtraCharges(prev => prev.filter((_, idx) => idx !== index));
  };

  const selectChargePreset = (preset) => {
    setChargeForm(prev => ({
      ...prev,
      reason: preset.reason,
      amount: String(preset.amount)
    }));
  };

  const closeChargeModal = () => {
    setShowChargeModal(false);
    setChargeForm({ reason: '', amount: '', note: '' });
  };

  const submitCheckIn = async (options = { force: false }) => {
    let forceZoneUpdate = Boolean(options.force);
    try {
      const token = localStorage.getItem('token');
      const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      const weightValue = parseFloat(formData.weight);

      if (Number.isNaN(weightValue) || weightValue <= 0) {
        alert('Please enter a valid weight');
        return;
      }

      if (!forceZoneUpdate) {
        const recommendedZoneName = resolveZoneNameByWeight(selectedBooking.pet?.type, weightValue);
        const currentZoneName = typeof selectedBooking.zone === 'string'
          ? selectedBooking.zone
          : selectedBooking.zone?.zoneName;
        if (recommendedZoneName && currentZoneName && recommendedZoneName !== currentZoneName) {
          const confirmUpdate = window.confirm(`Pet weight indicates ${recommendedZoneName}. Update zone before check-in?`);
          if (!confirmUpdate) {
            return;
          }
          forceZoneUpdate = true;
        }
      }

      const payload = {
        checkInWeight: weightValue,
        notes: formData.notes,
        additionalCharges: extraCharges.map(charge => ({
          reason: charge.reason,
          amount: typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount),
          note: charge.note
        })),
        forceZoneUpdate
      };

      if (selectedBooking.pet?.status === 'approved_with_vaccine_required' && formData.vaccineDate) {
        payload.vaccineRecorded = true;
        payload.vaccineDate = formData.vaccineDate;
        payload.vaccineTypes = formData.vaccineTypes || [];
      }

      const response = await axios.put(
        `${baseURL}/api/bookings/${selectedBooking._id}/check-in`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (selectedBooking.pet?.status === 'approved_with_vaccine_required') {
        await axios.put(
          `${baseURL}/api/pets/${selectedBooking.pet._id}`,
          { status: 'approved' },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }

      const zoneInfo = response.data?.data?.zoneChange;
      const addedChargeCount = response.data?.data?.addedCharges?.length || 0;
      const updatedBooking = response.data?.data?.booking;
      if (updatedBooking) {
        setSelectedBooking(updatedBooking);
      }

      let successMessage = 'Check-in successful';
      if (zoneInfo?.newZoneName) {
        successMessage += `\nZone updated to ${zoneInfo.newZoneName}`;
      }
      if (addedChargeCount > 0) {
        successMessage += `\nAdded ${addedChargeCount} additional charge${addedChargeCount > 1 ? 's' : ''}.`;
      }
      alert(successMessage);
      setExtraCharges([]);
      setChargeForm({ reason: '', amount: '', note: '' });
      setShowModal(false);
      fetchBookings();
    } catch (error) {
      if (!forceZoneUpdate && error.response?.status === 409 && error.response?.data?.requiresZoneConfirmation) {
        const confirmUpdate = window.confirm(error.response.data?.message || 'Pet weight exceeds limit. Zone will be updated.');
        if (confirmUpdate) {
          await submitCheckIn({ force: true });
        }
        return;
      }
      console.error('Error checking in:', error);
      alert(error.response?.data?.message || 'Failed to check-in');
    }
  };

  const submitCheckOut = async () => {
    try {
      const token = localStorage.getItem('token');
      const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

      const checkOutDate = new Date();
      const scheduledCheckOut = new Date(selectedBooking.checkOutDate);
      const hoursLate = Math.max(0, Math.ceil((checkOutDate - scheduledCheckOut) / (1000 * 60 * 60)));
      const lateFee = hoursLate > 0 ? hoursLate * 50 : 0;

      const payload = {
        checkOutWeight: parseFloat(formData.weight),
        notes: formData.notes,
        actualCheckOutTime: checkOutDate.toISOString(),
        hoursLate,
        overtimeFee: lateFee,
      };

      await axios.post(
        `${baseURL}/api/bookings/${selectedBooking._id}/complete-checkout`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      alert('Check-out successful');
      setShowModal(false);
      fetchBookings();
    } catch (error) {
      console.error('Error checking out:', error);
      alert(error.response?.data?.message || 'Failed to check-out');
    }
  };

  const filteredBookings = bookings.filter(
    (booking) =>
      booking.customer?.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      booking.customer?.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      booking.pet?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Check-In / Check-Out</h2>
        <p className="text-gray-600 mt-1">Manage pet check-ins and check-outs</p>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex space-x-4 mb-6">
          <button
            onClick={() => setActiveTab('checkin')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${
              activeTab === 'checkin'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            📥 Check-In ({bookings.length})
          </button>
          <button
            onClick={() => setActiveTab('checkout')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${
              activeTab === 'checkout'
                ? 'bg-orange-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            📤 Check-Out ({bookings.length})
          </button>
        </div>

        {/* Search */}
        <input
          type="text"
          placeholder="Search by customer name or pet name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Bookings List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredBookings.length === 0 ? (
          <div className="col-span-full bg-white rounded-xl shadow-md p-12 text-center">
            <p className="text-gray-500 text-lg">
              {activeTab === 'checkin'
                ? 'No check-ins scheduled for today'
                : 'No check-outs scheduled for today'}
            </p>
          </div>
        ) : (
          filteredBookings.map((booking) => (
            <div key={booking._id} className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
              {/* Pet Info */}
              <div className="flex items-center space-x-4 mb-4">
                {booking.pet?.petImage ? (
                  <img
                    src={booking.pet.petImage}
                    alt={booking.pet.name}
                    className="w-16 h-16 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-2xl">
                    🐾
                  </div>
                )}
                <div>
                  <h3 className="font-semibold text-lg text-gray-800">{booking.pet?.name}</h3>
                  <p className="text-sm text-gray-600 capitalize">
                    {booking.pet?.type} • {booking.pet?.species}
                  </p>
                </div>
              </div>

              {/* Customer Info */}
              <div className="mb-4 pb-4 border-b border-gray-200">
                <p className="text-sm text-gray-600">Customer</p>
                <p className="font-medium text-gray-800">
                  {booking.customer?.displayName || booking.customer?.username}
                </p>
              </div>

              {/* Booking Details */}
              <div className="space-y-2 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Booking ID:</span>
                  <span className="font-medium text-gray-800">#{booking._id.slice(-6)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Duration:</span>
                  <span className="font-medium text-gray-800">{booking.duration} days</span>
                </div>
                {booking.zone && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Zone:</span>
                    <span className="font-medium text-blue-600">{booking.zone?.zoneName || booking.zone}</span>
                  </div>
                )}
                {activeTab === 'checkin' && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Check-In Date:</span>
                    <span className="font-medium text-gray-800">
                      {new Date(booking.checkInDate).toLocaleDateString('th-TH')}
                    </span>
                  </div>
                )}
                {activeTab === 'checkout' && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Check-Out Date:</span>
                    <span className="font-medium text-gray-800">
                      {new Date(booking.checkOutDate).toLocaleDateString('th-TH')}
                    </span>
                  </div>
                )}
              </div>

              {/* Vaccination Alert */}
              {activeTab === 'checkin' && booking.pet?.status === 'approved_with_vaccine_required' && (
                <div className="mb-4 p-3 bg-yellow-50 border-l-4 border-yellow-500 rounded-lg">
                  <p className="text-sm font-semibold text-yellow-800">
                    ⚠️ Vaccination Required
                  </p>
                  <p className="text-xs text-yellow-700 mt-1">
                    This pet requires vaccination before boarding. Please handle vaccination during check-in.
                  </p>
                </div>
              )}

              {/* Services Info */}
              {(booking.additionalServices?.length > 0 || booking.additionalVaccines?.length > 0) && (
                <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                  <div className="space-y-2">
                    {/* Addon Services */}
                    {booking.additionalServices && booking.additionalServices.length > 0 && (
                      <div>
                        <p className="text-xs text-blue-600 font-medium mb-1">Additional Services:</p>
                        <div className="flex flex-wrap gap-2">
                          {booking.additionalServices.map((addon, index) => (
                            <span key={index} className="px-2 py-1 bg-purple-100 text-purple-800 rounded text-xs font-medium">
                              ⭐ {addon.name || `Service ${index + 1}`} {addon.price && `฿${addon.price}`}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Vaccines */}
                    {booking.additionalVaccines && booking.additionalVaccines.length > 0 && (
                      <div>
                        <p className="text-xs text-blue-600 font-medium mb-1">Vaccines ({booking.additionalVaccines.length}):</p>
                        <div className="flex flex-wrap gap-2">
                          {booking.additionalVaccines.map((vaccine, index) => (
                            <span key={index} className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs font-medium">
                              💉 {vaccine.name || `Vaccine ${index + 1}`}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Action Button */}
              <button
                onClick={() => (activeTab === 'checkin' ? handleCheckIn(booking) : handleCheckOut(booking))}
                className={`w-full py-3 rounded-lg font-medium text-white transition-colors ${
                  activeTab === 'checkin'
                    ? 'bg-blue-600 hover:bg-blue-700'
                    : 'bg-orange-600 hover:bg-orange-700'
                }`}
              >
                {activeTab === 'checkin' ? '📥 Check-In' : '📤 Check-Out'}
              </button>
            </div>
          ))
        )}
      </div>

      {/* Modal */}
      {showModal && selectedBooking && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 max-w-lg w-full max-h-screen overflow-y-auto relative">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-full text-gray-600 hover:text-gray-800 transition-colors"
              title="Close"
            >
              ×
            </button>
            <h3 className="text-2xl font-bold mb-6 text-gray-800">
              {activeTab === 'checkin' ? '📥 Check-In' : '📤 Check-Out'}: {selectedBooking.pet?.name}
            </h3>

            {/* Vaccination Warning for Check-In */}
            {activeTab === 'checkin' && selectedBooking.pet?.status === 'approved_with_vaccine_required' && (
              <div className="mb-6 p-4 bg-yellow-50 border-2 border-yellow-500 rounded-lg">
                <p className="text-sm font-bold text-yellow-800 mb-2">⚠️ Vaccination Alert</p>
                <p className="text-sm text-yellow-700">
                  This pet requires vaccination before boarding. Please ensure vaccination is completed and recorded.
                </p>
              </div>
            )}

            {/* Pet Details */}
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Pet Name</p>
                  <p className="font-medium">{selectedBooking.pet?.name}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Type</p>
                  <p className="font-medium capitalize">{selectedBooking.pet?.type}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Customer</p>
                  <p className="font-medium">
                    {selectedBooking.customer?.displayName || selectedBooking.customer?.username}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Duration</p>
                  <p className="font-medium">{selectedBooking.duration} days</p>
                </div>
                {selectedBooking.zone && (
                  <div className="col-span-2">
                    <p className="text-sm text-gray-600">Zone</p>
                    <p className="font-medium text-blue-600">{selectedBooking.zone?.zoneName || selectedBooking.zone}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Services Display */}
            {(selectedBooking.services?.length > 0 || selectedBooking.additionalServices?.length > 0 || selectedBooking.additionalVaccines?.length > 0) && (
              <div className="mb-6 p-3 bg-blue-50 rounded-lg">
             
                <div className="space-y-2">
    
                  
                  {/* Addon Services */}
                  {selectedBooking.additionalServices && selectedBooking.additionalServices.length > 0 && (
                    <div>
                      <p className="text-xs text-blue-600 font-medium mb-1">Additional Services:</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedBooking.additionalServices.map((addon, index) => (
                          <span key={index} className="px-2 py-1 bg-purple-100 text-purple-800 rounded text-xs font-medium">
                            ⭐ {addon.name || `Service ${index + 1}`} {addon.price && `฿${addon.price}`}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Vaccines */}
                  {selectedBooking.additionalVaccines && selectedBooking.additionalVaccines.length > 0 && (
                    <div>
                      <p className="text-xs text-blue-600 font-medium mb-1">Vaccines ({selectedBooking.additionalVaccines.length}):</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedBooking.additionalVaccines.map((vaccine, index) => (
                          <span key={index} className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs font-medium">
                            💉 {vaccine.name || `Vaccine ${index + 1}`}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Weight Input */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Weight (kg) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.1"
                value={formData.weight}
                onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter pet weight"
                required
              />
            </div>

            {/* Notes */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={4}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Any observations or special notes..."
              />
            </div>

            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-gray-700">Additional Charges</label>
                <button
                  type="button"
                  onClick={() => setShowChargeModal(true)}
                  className="px-3 py-2 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200"
                >
                  Add Extra Charge
                </button>
              </div>
              {selectedBooking.additionalCharges?.length > 0 && (
                <div className="mb-3">
                  <p className="text-xs font-semibold text-gray-600">Existing Charges</p>
                  <div className="mt-2 space-y-2">
                    {selectedBooking.additionalCharges.map((charge, index) => (
                      <div
                        key={`existing-charge-${index}`}
                        className="flex justify-between items-center bg-gray-100 rounded-lg px-3 py-2 text-sm text-gray-700"
                      >
                        <div>
                          <p className="font-medium">{charge.reason}</p>
                          <p className="text-xs text-gray-500">
                            ฿{(typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount) || 0).toFixed(2)} • {charge.status?.toUpperCase()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-gray-600">
                    <div className="flex justify-between">
                      <span>Total recorded</span>
                      <span className="font-semibold text-gray-800">฿{existingChargeSummary.total.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pending</span>
                      <span className="font-semibold text-amber-600">฿{existingChargeSummary.pending.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Paid</span>
                      <span className="font-semibold text-emerald-600">฿{existingChargeSummary.paid.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              )}
              {extraCharges.length === 0 ? (
                <p className="text-sm text-gray-500">No new extra charges added.</p>
              ) : (
                <div className="space-y-2">
                  {extraCharges.map((charge, index) => (
                    <div
                      key={`new-charge-${index}`}
                      className="flex items-center justify-between bg-blue-50 rounded-lg px-3 py-2 text-sm text-blue-700"
                    >
                      <div>
                        <p className="font-semibold">{charge.reason}</p>
                        <p className="text-xs text-blue-500">
                          ฿{(typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount) || 0).toFixed(2)}
                          {charge.note ? ` • ${charge.note}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeExtraCharge(index)}
                        className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <div className="text-xs text-blue-600 font-semibold text-right">
                    Total new charges: ฿{totalExtraChargeAmount.toFixed(2)}
                  </div>
                </div>
              )}
              {(selectedBooking.additionalCharges?.length > 0 || extraCharges.length > 0) && (
                <div className="mt-4 flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700">
                  <span>Projected pending after additions</span>
                  <span className="font-semibold">฿{projectedPendingTotal.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Vaccine Recording Section (Check-in only) */}
            {activeTab === 'checkin' && selectedBooking.pet?.status === 'approved_with_vaccine_required' && (
              <div className="mb-6 p-4 bg-blue-50 border-2 border-blue-300 rounded-lg">
                <h4 className="font-bold text-blue-800 mb-4">💉 Vaccine Recording</h4>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Vaccination Date
                  </label>
                  <input
                    type="date"
                    value={formData.vaccineDate}
                    onChange={(e) => setFormData({ ...formData, vaccineDate: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Vaccine Types</label>
                  <div className="space-y-2">
                    {['Rabies', 'DHPP/FVRCP', 'FeLV', 'FIV', 'URI Prevention', 'Coronavirus'].map((type) => (
                      <label key={type} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={formData.vaccineTypes.includes(type)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormData({ ...formData, vaccineTypes: [...formData.vaccineTypes, type] });
                            } else {
                              setFormData({ ...formData, vaccineTypes: formData.vaccineTypes.filter(v => v !== type) });
                            }
                          }}
                          className="w-4 h-4 text-blue-600 rounded"
                        />
                        <span className="ml-2 text-sm text-gray-700">{type}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Late Checkout Display (Check-out only) */}
            {activeTab === 'checkout' && selectedBooking && (
              <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-lg">
                <h4 className="font-bold text-orange-800 mb-3">⏰ Checkout Information</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">Scheduled Check-out</p>
                    <p className="font-medium text-gray-800">{new Date(selectedBooking.checkOutDate).toLocaleString('th-TH')}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Current Time</p>
                    <p className="font-medium text-gray-800">{new Date().toLocaleString('th-TH')}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Buttons */}
            <div className="flex space-x-4">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-6 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={activeTab === 'checkin' ? submitCheckIn : submitCheckOut}
                disabled={!formData.weight}
                className={`flex-1 px-6 py-3 rounded-lg font-medium text-white transition-colors ${
                  activeTab === 'checkin'
                    ? 'bg-blue-600 hover:bg-blue-700'
                    : 'bg-orange-600 hover:bg-orange-700'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                Confirm {activeTab === 'checkin' ? 'Check-In' : 'Check-Out'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showChargeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 relative">
            <button
              onClick={closeChargeModal}
              className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-full text-gray-600 hover:text-gray-800 transition-colors"
            >
              ×
            </button>
            <h4 className="text-xl font-bold text-gray-800 mb-4">Add Additional Charge</h4>
            <div className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-gray-700 mb-2">Quick presets</p>
                <div className="flex flex-wrap gap-2">
                  {chargePresets.map((preset) => (
                    <button
                      key={preset.reason}
                      type="button"
                      onClick={() => selectChargePreset(preset)}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        chargeForm.reason === preset.reason && Number(chargeForm.amount) === preset.amount
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {preset.reason} • ฿{preset.amount}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Reason</label>
                <input
                  type="text"
                  value={chargeForm.reason}
                  onChange={(e) => setChargeForm(prev => ({ ...prev, reason: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter charge reason"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Amount (฿)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={chargeForm.amount}
                  onChange={(e) => setChargeForm(prev => ({ ...prev, amount: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Note (optional)</label>
                <textarea
                  rows={3}
                  value={chargeForm.note}
                  onChange={(e) => setChargeForm(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Add additional details"
                />
              </div>
              <div className="flex items-center justify-between text-sm text-gray-600">
                <span>Charge preview</span>
                <span className="font-semibold text-gray-900">฿{!Number.isNaN(parsedChargeAmount) && parsedChargeAmount > 0 ? parsedChargeAmount.toFixed(2) : '0.00'}</span>
              </div>
              <div className="flex space-x-3 pt-2">
                <button
                  type="button"
                  onClick={closeChargeModal}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={addExtraCharge}
                  disabled={!isChargeFormValid}
                  className={`flex-1 px-4 py-2 rounded-lg font-semibold text-white transition-colors ${
                    isChargeFormValid ? 'bg-blue-600 hover:bg-blue-700' : 'bg-blue-300 cursor-not-allowed'
                  }`}
                >
                  Add Charge
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckInOut;
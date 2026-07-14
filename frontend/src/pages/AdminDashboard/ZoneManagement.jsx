import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, AlertCircle, CheckCircle, Eye, ArrowRight } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const ZoneManagement = () => {
  const navigate = useNavigate();
  const [zones, setZones] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedZone, setSelectedZone] = useState(null);
  const [zoneOccupancy, setZoneOccupancy] = useState(null); 
  const [editingZone, setEditingZone] = useState(null);
  const [relocatingPet, setRelocatingPet] = useState(null);
  const [availableZones, setAvailableZones] = useState([]);
  const [toast, setToast] = useState(null);
  const [relocateReason, setRelocateReason] = useState('');
  const [forceOverride, setForceOverride] = useState(false);
  const [isRelocating, setIsRelocating] = useState(false);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const [formData, setFormData] = useState({
    zoneName: '',
    capacity: '',
    petTypes: [],
    dailyRate: '',
    description: '',
    amenities: [],
    maxPetWeight: '',
    minPetWeight: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchZones();
    fetchStats();
  }, []);

  const fetchZones = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/zones`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        setZones(response.data.data.zones || []);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching zones:', error);
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/zones/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchZoneOccupancy = async (zoneId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/zones/${zoneId}/occupancy`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        setZoneOccupancy(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching zone occupancy:', error);
    }
  };

  const openCreateModal = () => {
    setEditingZone(null);
    setFormData({
      zoneName: '',
      capacity: '',
      petTypes: [],
      dailyRate: '',
      description: '',
      amenities: [],
      maxPetWeight: '',
      minPetWeight: '',
    });
    setError('');
    setShowModal(true);
  };

  const openEditModal = (zone) => {
    setEditingZone(zone);
    setFormData({
      zoneName: zone.zoneName,
      capacity: zone.capacity,
      petTypes: zone.petTypes || [],
      dailyRate: zone.dailyRate || '',
      description: zone.description || '',
      amenities: zone.amenities || [],
      maxPetWeight: zone.maxPetWeight || '',
      minPetWeight: zone.minPetWeight || '',
    });
    setError('');
    setShowModal(true);
  };

  const openDetailsModal = async (zone) => {
    setSelectedZone(zone);
    await fetchZoneOccupancy(zone._id);
    setShowDetailsModal(true);
  };

  const openRelocateModal = async (pet) => {
    setRelocatingPet(pet);
    setRelocateReason('');
    setForceOverride(false);
    setIsRelocating(false);
    // Fetch available zones for relocation
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/zones/available`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        // Filter zones that can accommodate this pet type
        // Exclude the current zone so they can move to other zones
        const compatibleZones = response.data.data.zones.filter(zone => {
          // Must support this pet type
          if (!zone.petTypes.includes(pet.petType)) return false;

          // Exclude current zone (don't allow "moving" to same zone)
          if (pet.currentZoneId && zone._id === pet.currentZoneId) return false;

          return true;
        });

        setAvailableZones(compatibleZones);
      }
    } catch (error) {
      console.error('Error fetching available zones:', error);
      showToast('error', 'Failed to load available zones');
    }
  };

  const handleRelocatePet = async (newZoneId) => {
    if (!relocatingPet || !newZoneId) {
      showToast('error', 'Pet or zone not selected');
      return;
    }

    setIsRelocating(true);
    try {
      const token = localStorage.getItem('token');
      const bookingId = relocatingPet.bookingId;
      
      // Validate data before sending
      if (!bookingId) {
        showToast('error', 'Invalid booking ID');
        setIsRelocating(false);
        return;
      }

      const payload = {
        newZoneId: newZoneId,
      };

      // Add optional fields if provided
      if (relocateReason.trim()) {
        payload.reason = relocateReason.trim();
      }
      if (forceOverride) {
        payload.forceOverride = true;
      }

      console.log('🚀 Sending relocation request:', {
        url: `${API_BASE_URL}/api/bookings/${bookingId}/move-zone`,
        payload,
        pet: relocatingPet.petName
      });

      const response = await axios.put(
        `${API_BASE_URL}/api/bookings/${bookingId}/move-zone`,
        payload,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data.success) {
        showToast('success', `✅ ${relocatingPet.petName} moved successfully!`);
        // Refresh zone occupancy data
        if (selectedZone) {
          await fetchZoneOccupancy(selectedZone._id);
        }
        // Refresh zones list
        await fetchZones();
        setRelocatingPet(null);
      }
    } catch (error) {
      console.error('❌ Error relocating pet:', error);
      console.error('Response data:', error.response?.data);
      console.error('Request config:', error.config);
      
      const errorMessage = error.response?.data?.message || error.message || 'Failed to relocate pet';
      showToast('error', errorMessage);
    } finally {
      setIsRelocating(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handlePetTypeChange = (type) => {
    setFormData({
      ...formData,
      petTypes: formData.petTypes.includes(type)
        ? formData.petTypes.filter(t => t !== type)
        : [...formData.petTypes, type],
    });
  };

  const handleAmenityChange = (amenity) => {
    setFormData({
      ...formData,
      amenities: formData.amenities.includes(amenity)
        ? formData.amenities.filter(a => a !== amenity)
        : [...formData.amenities, amenity],
    });
  };

  const validateForm = () => {
    if (!formData.zoneName.trim()) {
      setError('Zone name is required');
      return false;
    }
    if (!formData.capacity || parseInt(formData.capacity) <= 0) {
      setError('Capacity must be a positive number');
      return false;
    }
    if (formData.petTypes.length === 0) {
      setError('Select at least one pet type');
      return false;
    }
    if (!formData.dailyRate || parseFloat(formData.dailyRate) <= 0) {
      setError('Daily rate must be a positive number');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      const token = localStorage.getItem('token');
      const payload = {
        zoneName: formData.zoneName,
        capacity: parseInt(formData.capacity),
        petTypes: formData.petTypes,
        dailyRate: parseFloat(formData.dailyRate),
        description: formData.description,
        amenities: formData.amenities,
        maxPetWeight: formData.maxPetWeight ? parseFloat(formData.maxPetWeight) : undefined,
        minPetWeight: formData.minPetWeight ? parseFloat(formData.minPetWeight) : undefined,
      };

      if (editingZone) {
        await axios.put(
          `${API_BASE_URL}/api/zones/${editingZone._id}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setSuccess('Zone updated successfully!');
      } else {
        await axios.post(
          `${API_BASE_URL}/api/zones`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setSuccess('Zone created successfully!');
      }

      setTimeout(() => {
        setSuccess('');
        setShowModal(false);
        fetchZones();
        fetchStats();
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save zone');
    }
  };

  const handleDeleteZone = async (zoneId) => {
    if (!window.confirm('Are you sure you want to delete this zone?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/api/zones/${zoneId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setSuccess('Zone deleted successfully!');
      setTimeout(() => {
        setSuccess('');
        fetchZones();
        fetchStats();
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete zone');
    }
  };

  const getOccupancyColor = (occupancy) => {
    if (occupancy >= 90) return 'bg-red-100 text-red-800';
    if (occupancy >= 70) return 'bg-yellow-100 text-yellow-800';
    return 'bg-green-100 text-green-800';
  };

  const getOccupancyStatus = (occupancy) => {
    if (occupancy >= 90) return '🔴 Nearly Full';
    if (occupancy >= 70) return '🟡 High';
    return '🟢 Available';
  };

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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">🏨 Zone Management</h2>
          <p className="text-gray-600 mt-1">Manage pet zones and capacity</p>
        </div>
        <div className="space-x-2">
          <button
            onClick={openCreateModal}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors flex items-center space-x-2"
          >
            <Plus size={20} /> New Zone
          </button>
          <button
            onClick={() => navigate('/admin')}
            className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>

      {/* Success Message */}
      {success && (
        <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded-lg text-green-700 flex items-center">
          <CheckCircle size={20} className="mr-3" />
          {success}
        </div>
      )}

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl shadow-md p-6">
            <p className="text-sm text-gray-600">โซนทั้งหมด</p>
            <p className="text-3xl font-bold text-blue-600">{stats.totalZones}</p>
          </div>
          <div className="bg-white rounded-xl shadow-md p-6">
            <p className="text-sm text-gray-600">ความจุรวม</p>
            <p className="text-3xl font-bold text-purple-600">{stats.totalCapacity}</p>
          </div>
          <div className="bg-white rounded-xl shadow-md p-6">
            <p className="text-sm text-gray-600">จำนวนสัตว์เลี้ยงที่ฝากตอนนี้</p>
            <p className="text-3xl font-bold text-orange-600">{stats.totalOccupied}</p>
          </div>
          <div className="bg-white rounded-xl shadow-md p-6">
            <p className="text-sm text-gray-600">โซนที่ว่าง</p>
            <p className="text-3xl font-bold text-green-600">{stats.availableSlots}</p>
          </div>
        </div>
      )}

      {/* Zones Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {zones.length === 0 ? (
          <div className="col-span-full bg-white rounded-xl shadow-md p-12 text-center">
            <p className="text-gray-500 text-lg mb-4">No zones created yet</p>
            <button
              onClick={openCreateModal}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors inline-flex items-center space-x-2"
            >
              <Plus size={20} /> Create First Zone
            </button>
          </div>
        ) : (
          zones.map((zone) => {
            const occupancyRate = Math.round((zone.occupied / zone.capacity) * 100);
            return (
              <div key={zone._id} className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
                {/* Zone Header */}
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-800">{zone.zoneName}</h3>
                  <div className={`px-3 py-1 rounded-full text-sm font-semibold ${getOccupancyColor(occupancyRate)}`}>
                    {getOccupancyStatus(occupancyRate)}
                  </div>
                </div>

                {/* Pet Types */}
                <div className="mb-4">
                  <p className="text-sm text-gray-600 mb-2">Pet Types:</p>
                  <div className="flex flex-wrap gap-2">
                    {zone.petTypes && zone.petTypes.length > 0 ? (
                      zone.petTypes.map((type) => (
                        <span key={type} className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                          {type === 'dog' ? '🐕 Dog' : type === 'cat' ? '🐈 Cat' : type}
                        </span>
                      ))
                    ) : (
                      <span className="text-gray-500 text-sm">Not specified</span>
                    )}
                  </div>
                </div>

                {/* Occupancy Progress */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-gray-700">Occupancy</p>
                    <p className="text-sm font-bold text-gray-800">
                      {zone.occupied} / {zone.capacity}
                    </p>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${
                        occupancyRate >= 90
                          ? 'bg-red-500'
                          : occupancyRate >= 70
                          ? 'bg-yellow-500'
                          : 'bg-green-500'
                      }`}
                      style={{ width: `${occupancyRate}%` }}
                    ></div>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">{occupancyRate}% Full</p>
                </div>

                {/* Zone Details */}
                <div className="space-y-2 mb-4 pb-4 border-b border-gray-200">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Daily Rate:</span>
                    <span className="font-medium text-gray-800">฿{zone.dailyRate || '-'}</span>
                  </div>
                  {(zone.minPetWeight || zone.maxPetWeight) && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Weight Range:</span>
                      <span className="font-medium text-gray-800">
                        {zone.minPetWeight || '0'} - {zone.maxPetWeight || '∞'} kg
                      </span>
                    </div>
                  )}
                  {zone.description && (
                    <div className="text-sm text-gray-600">
                      <span className="text-gray-700">Description:</span> {zone.description}
                    </div>
                  )}
                  {zone.amenities && zone.amenities.length > 0 && (
                    <div className="text-sm">
                      <p className="text-gray-600">Amenities:</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {zone.amenities.map((amenity) => (
                          <span key={amenity} className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                            {amenity}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex space-x-2">
                  <button
                    onClick={() => openDetailsModal(zone)}
                    className="flex-1 bg-green-50 hover:bg-green-100 text-green-600 px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center space-x-2"
                  >
                    <Eye size={18} /> View Pets
                  </button>
                  <button
                    onClick={() => openEditModal(zone)}
                    className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-600 px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center space-x-2"
                  >
                    <Edit2 size={18} /> Edit
                  </button>
                  <button
                    onClick={() => handleDeleteZone(zone._id)}
                    className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center space-x-2"
                  >
                    <Trash2 size={18} /> Delete
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 rounded-t-xl">
              <h3 className="text-2xl font-bold">
                {editingZone ? '✏️ Edit Zone' : '➕ Create New Zone'}
              </h3>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              {error && (
                <div className="mb-4 bg-red-50 border-l-4 border-red-500 p-4 rounded-lg text-red-700 flex items-center">
                  <AlertCircle size={20} className="mr-3" />
                  {error}
                </div>
              )}

              {success && (
                <div className="mb-4 bg-green-50 border-l-4 border-green-500 p-4 rounded-lg text-green-700 flex items-center">
                  <CheckCircle size={20} className="mr-3" />
                  {success}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Zone Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Zone Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="zoneName"
                    value={formData.zoneName}
                    onChange={handleInputChange}
                    placeholder="e.g., Cat Zone, Small Dog Zone"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                {/* Capacity & Daily Rate */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Capacity <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="capacity"
                      value={formData.capacity}
                      onChange={handleInputChange}
                      placeholder="e.g., 10"
                      min="1"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Daily Rate (฿) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="dailyRate"
                      value={formData.dailyRate}
                      onChange={handleInputChange}
                      placeholder="e.g., 300"
                      min="0"
                      step="0.01"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>

                {/* Weight Limits */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Min Pet Weight (kg)
                    </label>
                    <input
                      type="number"
                      name="minPetWeight"
                      value={formData.minPetWeight}
                      onChange={handleInputChange}
                      placeholder="e.g., 0"
                      min="0"
                      step="0.1"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Max Pet Weight (kg)
                    </label>
                    <input
                      type="number"
                      name="maxPetWeight"
                      value={formData.maxPetWeight}
                      onChange={handleInputChange}
                      placeholder="e.g., 15"
                      min="0"
                      step="0.1"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>

                {/* Pet Types */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Pet Types <span className="text-red-500">*</span>
                  </label>
                  <div className="flex space-x-4">
                    {['dog', 'cat'].map((type) => (
                      <label key={type} className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.petTypes.includes(type)}
                          onChange={() => handlePetTypeChange(type)}
                          className="w-4 h-4 text-blue-600 rounded"
                        />
                        <span className="text-gray-700">
                          {type === 'dog' ? '🐕 Dogs' : '🐈 Cats'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Zone description or special notes..."
                    rows="3"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                {/* Amenities */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Amenities</label>
                  <div className="grid grid-cols-2 gap-3">
                    {['AC', 'Camera', 'Quiet Area', 'Playground', 'Heating', 'Water Bowl'].map((amenity) => (
                      <label key={amenity} className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.amenities.includes(amenity)}
                          onChange={() => handleAmenityChange(amenity)}
                          className="w-4 h-4 text-blue-600 rounded"
                        />
                        <span className="text-gray-700">{amenity}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Buttons */}
                <div className="flex space-x-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 px-6 py-2 rounded-lg font-medium transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
                  >
                    {editingZone ? 'Update Zone' : 'Create Zone'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Zone Details Modal */}
      {showDetailsModal && selectedZone && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              {/* Modal Header */}
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-800">
                  {selectedZone.zoneName} - Current Pets
                </h2>
                <button
                  onClick={() => setShowDetailsModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>

              {/* Zone Info */}
              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Capacity</p>
                    <p className="text-lg font-semibold">{selectedZone.capacity}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Occupied</p>
                    <p className="text-lg font-semibold">{selectedZone.occupied}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Available</p>
                    <p className="text-lg font-semibold">{selectedZone.capacity - selectedZone.occupied}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Occupancy Rate</p>
                    <p className="text-lg font-semibold">
                      {Math.round((selectedZone.occupied / selectedZone.capacity) * 100)}%
                    </p>
                  </div>
                </div>
              </div>

              {/* Current Pets */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-4">Current Pets in Zone</h3>
                {zoneOccupancy && zoneOccupancy.currentPets && zoneOccupancy.currentPets.length > 0 ? (
                  <div className="grid gap-4">
                    {zoneOccupancy.currentPets.map((pet) => (
                      <div key={pet.bookingId} className="bg-white border border-gray-200 rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-semibold text-gray-800">{pet.petName}</h4>
                            <p className="text-sm text-gray-600">
                              {pet.petType === 'dog' ? '🐕 Dog' : '🐈 Cat'} • {pet.petWeight} kg
                            </p>
                            <p className="text-sm text-gray-500">
                              Check-in: {new Date(pet.checkInDate).toLocaleDateString()}
                            </p>
                            <p className="text-sm text-gray-500">
                              Check-out: {new Date(pet.checkOutDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="text-right flex flex-col items-end space-y-2">
                            <div>
                              <p className="text-sm text-gray-600">Owner</p>
                              <p className="font-medium">{pet.customerName}</p>
                            </div>
                            {pet.petType !== 'dog' && (
                              <button
                                onClick={() => openRelocateModal({ ...pet, currentZoneId: selectedZone._id })}
                                className="bg-blue-50 hover:bg-blue-100 text-blue-600 px-3 py-1 rounded text-sm font-medium transition-colors"
                              >
                                Relocate
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <p>No pets currently in this zone</p>
                  </div>
                )}
              </div>

              {/* Close Button */}
              <div className="flex justify-end">
                <button
                  onClick={() => setShowDetailsModal(false)}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-6 py-2 rounded-lg font-medium transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Relocation Modal */}
      {relocatingPet && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4">
            <div className="p-6">
              {/* Modal Header */}
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-gray-800 flex items-center space-x-2">
                    <span>🚚 Move Pet</span>
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">Price remains unchanged</p>
                </div>
                <button
                  onClick={() => setRelocatingPet(null)}
                  disabled={isRelocating}
                  className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>

              {/* Pet & Zone Info */}
              <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-4 mb-6 border border-blue-100">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-gray-600 font-semibold uppercase">Pet</p>
                    <p className="text-lg font-bold text-gray-800">{relocatingPet.petName}</p>
                    <p className="text-sm text-gray-600">{relocatingPet.petType === 'dog' ? '🐕' : '🐈'} {relocatingPet.petWeight}kg</p>
                  </div>
                  <div className="flex items-center justify-center">
                    <ArrowRight size={24} className="text-blue-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 font-semibold uppercase">From</p>
                    <p className="text-lg font-bold text-gray-800">{selectedZone?.zoneName}</p>
                  </div>
                </div>
              </div>

              {/* Reason for Relocation */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason for Moving (Optional)
                </label>
                <textarea
                  value={relocateReason}
                  onChange={(e) => setRelocateReason(e.target.value)}
                  placeholder="e.g., prevent dog aggression, emergency placement, pet anxiety..."
                  rows="2"
                  disabled={isRelocating}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:opacity-50 resize-none"
                />
              </div>

              {/* Force Override (for admin use) */}
              <div className="mb-6 pb-6 border-b border-gray-200">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forceOverride}
                    onChange={(e) => setForceOverride(e.target.checked)}
                    disabled={isRelocating}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 disabled:opacity-50"
                  />
                  <span className="text-sm text-gray-700">⚙️ Admin Override (bypass weight/compatibility checks)</span>
                </label>
                {forceOverride && (
                  <p className="text-xs text-amber-600 mt-2">⚠️ Override enabled - validation rules will be bypassed</p>
                )}
              </div>

              {/* Available Zones */}
              <div className="mb-6">
                <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center space-x-2">
                  <span>🏠 Select New Zone</span>
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">{availableZones.length} available</span>
                </h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {availableZones.length > 0 ? (
                    availableZones.map((zone) => (
                      <button
                        key={zone._id}
                        onClick={() => handleRelocatePet(zone._id)}
                        disabled={zone._id === selectedZone?._id || isRelocating}
                        className={`w-full text-left p-3 rounded-lg border transition-all ${
                          zone._id === selectedZone?._id
                            ? 'bg-gray-100 border-gray-300 text-gray-500 cursor-not-allowed opacity-50'
                            : isRelocating
                            ? 'bg-gray-50 border-gray-200 cursor-not-allowed opacity-50'
                            : 'bg-white border-blue-200 hover:bg-blue-50 hover:border-blue-400 text-gray-800 hover:shadow-md'
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-semibold text-gray-800">{zone.zoneName}</p>
                            <p className="text-xs text-gray-600">
                              Capacity: {zone.availableSlots}/{zone.capacity} available
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold text-green-600">฿{zone.dailyRate}/day</p>
                            <p className="text-xs text-gray-500">Same price ✓</p>
                          </div>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg">
                      <p className="font-medium">No compatible zones available</p>
                      <p className="text-sm mt-1">Check zone capacity and pet type requirements</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-2">
                <button
                  onClick={() => setRelocatingPet(null)}
                  disabled={isRelocating}
                  className="bg-gray-200 hover:bg-gray-300 disabled:bg-gray-100 disabled:opacity-50 text-gray-800 px-6 py-2 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <div className={`px-4 py-3 rounded-lg shadow-lg ${
            toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'
          } text-white`}>
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
};

export default ZoneManagement;

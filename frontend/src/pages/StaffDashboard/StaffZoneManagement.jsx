import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { AlertCircle, CheckCircle, Eye } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const StaffZoneManagement = () => {
  const [zones, setZones] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedZone, setSelectedZone] = useState(null);
  const [zoneOccupancy, setZoneOccupancy] = useState(null);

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
    } catch (err) {
      console.error('Error fetching zones:', err);
      setError('Failed to load zones');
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
    } catch (err) {
      console.error('Error fetching stats:', err);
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
    } catch (err) {
      console.error('Error fetching zone occupancy:', err);
    }
  };

  const openDetailsModal = async (zone) => {
    setSelectedZone(zone);
    await fetchZoneOccupancy(zone._id);
    setShowDetailsModal(true);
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
      <div>
        <h2 className="text-2xl font-bold text-gray-800">🏨 Zone Status Overview</h2>
        <p className="text-gray-600 mt-1">View available zones and vacant slots</p>
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg text-red-700 flex items-center">
          <AlertCircle size={20} className="mr-3" />
          {error}
        </div>
      )}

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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {zones.length === 0 ? (
          <div className="col-span-full bg-white rounded-xl shadow-md p-12 text-center">
            <p className="text-gray-500 text-lg">No zones available</p>
          </div>
        ) : (
          zones.map((zone) => {
            const occupancyRate = Math.round((zone.occupied / zone.capacity) * 100);
            const vacantSlots = zone.capacity - zone.occupied;
            return (
              <div key={zone._id} className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-800">{zone.zoneName}</h3>
                  <div className={`px-3 py-1 rounded-full text-sm font-semibold ${getOccupancyColor(occupancyRate)}`}>
                    {getOccupancyStatus(occupancyRate)}
                  </div>
                </div>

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

                <div className="space-y-2 pb-4 border-b border-gray-200">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Daily Rate:</span>
                    <span className="font-medium text-gray-800">฿{zone.dailyRate || '-'}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Vacant Slots:</span>
                    <span className="font-bold text-green-600">{vacantSlots}</span>
                  </div>
                  {zone.description && (
                    <div className="text-sm text-gray-600 mt-2">
                      <span className="text-gray-700">Description:</span> {zone.description}
                    </div>
                  )}
                  {zone.amenities && zone.amenities.length > 0 && (
                    <div className="text-sm mt-2">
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

                <div className="pt-4">
                  <button
                    onClick={() => openDetailsModal(zone)}
                    className="w-full bg-green-50 hover:bg-green-100 text-green-600 px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center space-x-2"
                  >
                    <Eye size={18} /> View Pets in Zone
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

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
                          <div className="text-right">
                            <p className="text-sm text-gray-600">Owner</p>
                            <p className="font-medium">{pet.customerName}</p>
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
    </div>
  );
};

export default StaffZoneManagement;

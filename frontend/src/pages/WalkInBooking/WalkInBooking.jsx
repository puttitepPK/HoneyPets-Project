import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const WalkInBooking = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [services, setServices] = useState([]);
  const [pets, setPets] = useState([]);

  const [customerData, setCustomerData] = useState({
    username: '',
    phone: '',
    displayName: '',
    email: '',
    firstName: '',
    lastName: '',
  });

  const [petData, setPetData] = useState({
    name: '',
    type: 'dog',
    species: '',
    weight: '',
    birthYear: new Date().getFullYear(),
  });

  const [bookingData, setBookingData] = useState({
    checkInDate: '',
    checkOutDate: '',
    boardingServiceId: '',
    additionalServices: [],
    specialRequests: '',
  });

  const [createdCustomer, setCreatedCustomer] = useState(null);
  const [createdPet, setCreatedPet] = useState(null);
  const [searchPhone, setSearchPhone] = useState('');

  useEffect(() => {
    fetchServices();
  }, []);

  const fetchServices = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/services`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        setServices(response.data.data.services || []);
      }
    } catch (error) {
      console.error('Error fetching services:', error);
    }
  };

  const searchCustomer = async () => {
    if (!searchPhone) {
      alert('Please enter phone number');
      return;
    }

    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API_BASE_URL}/api/admin/users?phone=${searchPhone}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success && response.data.data.users.length > 0) {
        const user = response.data.data.users[0];
        setCreatedCustomer(user);
        setCustomerData({
          username: user.username,
          phone: user.phone,
          displayName: user.displayName,
          email: user.email,
          firstName: user.firstName || '',
          lastName: user.lastName || '',
        });

        const petsResponse = await axios.get(
          `${API_BASE_URL}/api/pets?owner=${user._id}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (petsResponse.data.success) {
          setPets(petsResponse.data.data.pets || []);
        }

        setStep(2);
      } else {
        alert('Customer not found. Please create a new customer.');
        setCustomerData({ ...customerData, phone: searchPhone });
        setStep(1);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error searching customer:', error);
      alert('Customer not found. Please create a new customer.');
      setCustomerData({ ...customerData, phone: searchPhone });
      setLoading(false);
    }
  };

  const createCustomer = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const response = await axios.post(
        `${API_BASE_URL}/api/protect/users/walkin`,
        customerData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setCreatedCustomer(response.data.data.user);
        alert(
          `Customer created! Default password: ${response.data.data.defaultPassword} (Last 4 digits of phone)`
        );
        setStep(2);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error creating customer:', error);
      alert(error.response?.data?.message || 'Failed to create customer');
      setLoading(false);
    }
  };

  const createPet = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const payload = {
        ...petData,
        owner: createdCustomer._id,
        approvalStatus: 'approved',
      };

      const response = await axios.post(`${API_BASE_URL}/api/pets`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        setCreatedPet(response.data.data.pet);
        setPets([...pets, response.data.data.pet]);
        alert('Pet created successfully!');
        setStep(3);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error creating pet:', error);
      alert('Failed to create pet');
      setLoading(false);
    }
  };

  const selectExistingPet = (pet) => {
    setCreatedPet(pet);
    setStep(3);
  };

  const createBooking = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const payload = {
        petId: createdPet._id,
        checkInDate: bookingData.checkInDate,
        checkOutDate: bookingData.checkOutDate,
        boardingServiceId: bookingData.boardingServiceId,
        additionalServices: bookingData.additionalServices,
        specialRequests: bookingData.specialRequests,
        channel: 'walk-in',
      };

      const response = await axios.post(`${API_BASE_URL}/api/bookings`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        alert('Walk-in booking created successfully!');
        navigate('/staff/bookings');
      }

      setLoading(false);
    } catch (error) {
      console.error('Error creating booking:', error);
      alert(error.response?.data?.message || 'Failed to create booking');
      setLoading(false);
    }
  };

  const boardingServices = services.filter((s) => s.category === 'boarding');
  const additionalServicesList = services.filter(
    (s) => s.category !== 'boarding'
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Walk-In Booking</h2>
          <p className="text-gray-600 mt-1">Create booking for walk-in customers</p>
        </div>
        <button
          onClick={() => navigate(-1)}
          className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-lg transition-colors"
        >
          ← Back
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex space-x-4">
            <StepIndicator number={1} label="Customer" active={step >= 1} />
            <StepIndicator number={2} label="Pet" active={step >= 2} />
            <StepIndicator number={3} label="Booking" active={step >= 3} />
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-6">
            <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-lg mb-6">
              <p className="text-blue-800 font-medium">
                Step 1: Search or Create Customer
              </p>
            </div>

            <div className="flex space-x-4 mb-6">
              <input
                type="text"
                placeholder="Search by phone number"
                value={searchPhone}
                onChange={(e) => setSearchPhone(e.target.value)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <button
                onClick={searchCustomer}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                🔍 Search
              </button>
            </div>

            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold mb-4">
                Or Create New Customer
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Username <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={customerData.username}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, username: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={customerData.phone}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, phone: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={customerData.displayName}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, displayName: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={customerData.email}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, email: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={customerData.firstName}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, firstName: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={customerData.lastName}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, lastName: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <button
                onClick={createCustomer}
                disabled={loading || !customerData.username || !customerData.phone}
                className="mt-6 bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                Create Customer →
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded-lg mb-6">
              <p className="text-green-800 font-medium">
                Step 2: Select or Create Pet for {createdCustomer?.displayName}
              </p>
            </div>

            {pets.length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-4">Existing Pets</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {pets.map((pet) => (
                    <div
                      key={pet._id}
                      onClick={() => selectExistingPet(pet)}
                      className="bg-white border-2 border-gray-200 hover:border-blue-500 rounded-lg p-4 cursor-pointer transition-all"
                    >
                      <h4 className="font-semibold text-lg">{pet.name}</h4>
                      <p className="text-sm text-gray-600 capitalize">
                        {pet.type} • {pet.species}
                      </p>
                      <p className="text-sm text-gray-500">{pet.weight} kg</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold mb-4">Or Create New Pet</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Pet Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={petData.name}
                    onChange={(e) =>
                      setPetData({ ...petData, name: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={petData.type}
                    onChange={(e) =>
                      setPetData({ ...petData, type: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="dog">Dog</option>
                    <option value="cat">Cat</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Species/Breed
                  </label>
                  <input
                    type="text"
                    value={petData.species}
                    onChange={(e) =>
                      setPetData({ ...petData, species: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={petData.weight}
                    onChange={(e) =>
                      setPetData({ ...petData, weight: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Birth Year
                  </label>
                  <input
                    type="number"
                    value={petData.birthYear}
                    onChange={(e) =>
                      setPetData({ ...petData, birthYear: e.target.value })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="flex space-x-4 mt-6">
                <button
                  onClick={() => setStep(1)}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-lg font-medium transition-colors"
                >
                  ← Back
                </button>
                <button
                  onClick={createPet}
                  disabled={loading || !petData.name}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  Create Pet →
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="bg-purple-50 border-l-4 border-purple-500 p-4 rounded-lg mb-6">
              <p className="text-purple-800 font-medium">
                Step 3: Create Booking for {createdPet?.name}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Check-In Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={bookingData.checkInDate}
                  onChange={(e) =>
                    setBookingData({ ...bookingData, checkInDate: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Check-Out Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={bookingData.checkOutDate}
                  onChange={(e) =>
                    setBookingData({ ...bookingData, checkOutDate: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Boarding Service <span className="text-red-500">*</span>
                </label>
                <select
                  value={bookingData.boardingServiceId}
                  onChange={(e) =>
                    setBookingData({
                      ...bookingData,
                      boardingServiceId: e.target.value,
                    })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="">Select boarding service</option>
                  {boardingServices.map((service) => (
                    <option key={service._id} value={service._id}>
                      {service.name} - ฿
                      {service.pricing?.[createdPet?.type]?.daily || 'N/A'}/day
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Additional Services
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {additionalServicesList.map((service) => (
                    <label
                      key={service._id}
                      className="flex items-center space-x-2 p-3 border border-gray-300 rounded-lg hover:border-blue-500 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={bookingData.additionalServices.includes(
                          service._id
                        )}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setBookingData({
                              ...bookingData,
                              additionalServices: [
                                ...bookingData.additionalServices,
                                service._id,
                              ],
                            });
                          } else {
                            setBookingData({
                              ...bookingData,
                              additionalServices:
                                bookingData.additionalServices.filter(
                                  (id) => id !== service._id
                                ),
                            });
                          }
                        }}
                        className="rounded text-blue-600"
                      />
                      <span className="text-sm">
                        {service.name} (฿{service.price})
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Special Requests
                </label>
                <textarea
                  value={bookingData.specialRequests}
                  onChange={(e) =>
                    setBookingData({
                      ...bookingData,
                      specialRequests: e.target.value,
                    })
                  }
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Any special instructions..."
                />
              </div>
            </div>

            <div className="flex space-x-4">
              <button
                onClick={() => setStep(2)}
                className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-lg font-medium transition-colors"
              >
                ← Back
              </button>
              <button
                onClick={createBooking}
                disabled={
                  loading ||
                  !bookingData.checkInDate ||
                  !bookingData.checkOutDate ||
                  !bookingData.boardingServiceId
                }
                className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                Create Booking ✓
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const StepIndicator = ({ number, label, active }) => (
  <div className="flex items-center space-x-2">
    <div
      className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-gray-200 text-gray-500'
      }`}
    >
      {number}
    </div>
    <span className={`font-medium ${active ? 'text-blue-600' : 'text-gray-500'}`}>
      {label}
    </span>
  </div>
);

export default WalkInBooking;

import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const PromotionManagement = () => {
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [selectedPromotion, setSelectedPromotion] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [notification, setNotification] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    discountPercentage: 10,
    expirationDate: '',
    description: ''
  });

  const [selectedCustomers, setSelectedCustomers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [searchCustomer, setSearchCustomer] = useState('');

  useEffect(() => {
    fetchPromotions();
  }, []);

  const fetchPromotions = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const params = new URLSearchParams();

      if (searchTerm) params.append('search', searchTerm);
      if (filterStatus !== 'all') params.append('status', filterStatus);

      const response = await axios.get(`${API_BASE_URL}/api/promotions/admin/all?${params}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        setPromotions(response.data.data.promotions);
      }
    } catch (error) {
      console.error('Error fetching promotions:', error);
      showNotification('Failed to fetch promotions', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async (searchQuery = '') => {
    try {
      const token = localStorage.getItem('token');
      const params = searchQuery ? `?search=${searchQuery}` : '';

      const response = await axios.get(
        `${API_BASE_URL}/api/promotions/admin/customers/list${params}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setCustomers(response.data.data.customers);
      }
    } catch (error) {
      console.error('Error fetching customers:', error);
    }
  };

  const handleCreatePromotion = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.expirationDate) {
      showNotification('Please fill in all required fields', 'error');
      return;
    }

    if (formData.discountPercentage < 1 || formData.discountPercentage > 100) {
      showNotification('Discount must be between 1-100%', 'error');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_BASE_URL}/api/promotions/create`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        showNotification('Promotion created successfully', 'success');
        setFormData({ name: '', discountPercentage: 10, expirationDate: '', description: '' });
        setShowCreateForm(false);
        fetchPromotions();
      }
    } catch (error) {
      showNotification(error.response?.data?.message || 'Failed to create promotion', 'error');
    }
  };

  const handleDeletePromotion = async (promotionId) => {
    if (!window.confirm('Are you sure you want to delete this promotion?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(
        `${API_BASE_URL}/api/promotions/${promotionId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        showNotification('Promotion deleted successfully', 'success');
        fetchPromotions();
      }
    } catch (error) {
      showNotification(error.response?.data?.message || 'Failed to delete promotion', 'error');
    }
  };

  const handleOpenSendModal = (promotion) => {
    setSelectedPromotion(promotion);
    setSelectedCustomers([]);
    setSearchCustomer('');
    setCustomers([]);
    setShowSendModal(true);
    fetchCustomers();
  };

  const handleSendPromotion = async () => {
    if (selectedCustomers.length === 0) {
      showNotification('Please select at least one customer', 'error');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_BASE_URL}/api/promotions/${selectedPromotion._id}/send`,
        { userIds: selectedCustomers },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        showNotification(`Promotion sent to ${selectedCustomers.length} customer(s)`, 'success');
        setShowSendModal(false);
        fetchPromotions();
      }
    } catch (error) {
      showNotification(error.response?.data?.message || 'Failed to send promotion', 'error');
    }
  };

  const showNotification = (message, type = 'info') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const handleSearchCustomer = (value) => {
    setSearchCustomer(value);
    if (value.trim()) {
      fetchCustomers(value);
    } else {
      fetchCustomers();
    }
  };

  if (loading && promotions.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {notification && (
        <div
          className={`p-4 rounded-lg ${
            notification.type === 'success'
              ? 'bg-green-100 text-green-800'
              : notification.type === 'error'
              ? 'bg-red-100 text-red-800'
              : 'bg-blue-100 text-blue-800'
          }`}
        >
          {notification.message}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">โปรโมชั่น</h2>
          <p className="text-gray-600 mt-1">Manage and send promotions to customers</p>
        </div>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
        >
          {showCreateForm ? '✕ Cancel' : '+ Create Promotion'}
        </button>
      </div>

      {showCreateForm && (
        <div className="bg-white rounded-xl shadow-md p-6">
          <h3 className="text-lg font-semibold mb-4">Create New Promotion</h3>
          <form onSubmit={handleCreatePromotion} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Promotion Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Summer Sale, VIP Discount"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Discount % <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={formData.discountPercentage || 10}
                    onChange={(e) =>
                      setFormData({ ...formData, discountPercentage: parseInt(e.target.value) || 10 })
                    }
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                  <span className="ml-2 text-gray-600">%</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Expiration Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={formData.expirationDate}
                  onChange={(e) => setFormData({ ...formData, expirationDate: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Optional description"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
              >
                ✓ Create Promotion
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <input
            type="text"
            placeholder="Search promotions..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              fetchPromotions();
            }}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />

          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              fetchPromotions();
            }}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
          </select>
        </div>

        {promotions.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-600">No promotions yet. Create one to get started!</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Name</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Discount</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Expires</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Users</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Used</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Status</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {promotions.map((promo) => (
                  <tr key={promo._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900 font-medium">{promo.name}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{promo.discountPercentage}%</td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {new Date(promo.expirationDate).toLocaleDateString('th-TH')}
                      {promo.remainingDays > 0 && promo.remainingDays <= 7 && (
                        <span className="ml-2 text-red-600 text-xs font-semibold">
                          ({promo.remainingDays}d left)
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">{promo.usersCount}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{promo.usedCount}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          promo.isExpired
                            ? 'bg-red-100 text-red-800'
                            : 'bg-green-100 text-green-800'
                        }`}
                      >
                        {promo.isExpired ? 'Expired' : 'Active'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm space-x-2">
                      <button
                        onClick={() => handleOpenSendModal(promo)}
                        className="text-blue-600 hover:text-blue-700 font-medium"
                      >
                        Send
                      </button>
                      <button
                        onClick={() => handleDeletePromotion(promo._id)}
                        className="text-red-600 hover:text-red-700 font-medium"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showSendModal && selectedPromotion && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-96 overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-800">
                Send {selectedPromotion.name} to Customers
              </h3>
            </div>

            <div className="p-6">
              <input
                type="text"
                placeholder="Search customers..."
                value={searchCustomer}
                onChange={(e) => handleSearchCustomer(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-4"
              />

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {customers.map((customer) => (
                  <label key={customer._id} className="flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedCustomers.includes(customer._id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedCustomers([...selectedCustomers, customer._id]);
                        } else {
                          setSelectedCustomers(selectedCustomers.filter(id => id !== customer._id));
                        }
                      }}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="ml-3">
                      <p className="font-medium text-gray-900">{customer.displayName}</p>
                      <p className="text-sm text-gray-500">{customer.email}</p>
                    </div>
                  </label>
                ))}
              </div>

              {customers.length === 0 && (
                <p className="text-center text-gray-500 py-4">No customers found</p>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 flex gap-3">
              <button
                onClick={handleSendPromotion}
                disabled={selectedCustomers.length === 0}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ✓ Send to {selectedCustomers.length} customer(s)
              </button>
              <button
                onClick={() => setShowSendModal(false)}
                className="flex-1 bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PromotionManagement;

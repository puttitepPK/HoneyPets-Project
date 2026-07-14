import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Upload, AlertCircle } from 'lucide-react';
import './Modal.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const EditPetModal = ({ pet, onClose, onUpdate, userRole }) => {
  const [formData, setFormData] = useState({
    name: pet.name || '',
    type: pet.type || 'dog',
    species: pet.species || '',
    birthYear: pet.birthYear || new Date().getFullYear(),
    weight: pet.weight || '',
    gender: pet.gender || 'unknown',
    color: pet.color || '',
    zone: pet.zone || '',
    petImage: pet.petImage || '',
    healthNotes: pet.healthNotes || '',
    specialNeeds: pet.specialNeeds || '',
    allergies: pet.allergies?.join(', ') || '',
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [preview, setPreview] = useState(pet.petImage || null);
  const [newImageFile, setNewImageFile] = useState(null);
  const [availableZones, setAvailableZones] = useState([]);

  // Admin-only check
  const canEdit = userRole === 'admin' || userRole === 'staff';

  // Fetch available zones
  useEffect(() => {
    const fetchZones = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`${API_BASE_URL}/api/zones/available`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.data.success) {
          setAvailableZones(response.data.data.zones || []);
        }
      } catch (error) {
        console.error('Error fetching zones:', error);
      }
    };

    if (canEdit) {
      fetchZones();
    }
  }, [canEdit]);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Pet name is required';
    if (!formData.weight || formData.weight <= 0) newErrors.weight = 'Valid weight is required';
    if (formData.birthYear >= new Date().getFullYear()) newErrors.birthYear = 'Invalid birth year';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrors({ ...errors, petImage: 'Image must be less than 5MB' });
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
        setNewImageFile(file);
        setFormData({ ...formData, petImage: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    if (errors[name]) {
      setErrors({ ...errors, [name]: '' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const updateData = {
        ...formData,
        zone: formData.zone === '' ? null : formData.zone,
        allergies: formData.allergies
          .split(',')
          .map(a => a.trim())
          .filter(a => a),
      };

      const response = await axios.put(
        `${API_BASE_URL}/api/pets/${pet._id}`,
        updateData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        onUpdate(response.data.data.pet);
      }
    } catch (error) {
      console.error('Error updating pet:', error);
      setErrors({
        submit: error.response?.data?.message || 'Failed to update pet',
      });
    } finally {
      setLoading(false);
    }
  };

  if (!canEdit) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2 className="modal-title">Permission Denied</h2>
            <button onClick={onClose} className="modal-close-btn">
              <X size={24} />
            </button>
          </div>
          <div className="modal-body">
            <div className="flex gap-3 items-start p-4 bg-red-50 border border-red-200 rounded">
              <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-red-900">Only admins can edit pet information</p>
                <p className="text-sm text-red-700 mt-1">
                  You don't have permission to modify this pet's data.
                </p>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button onClick={onClose} className="btn btn-secondary-large">
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2 className="modal-title">✏️ Edit Pet Information</h2>
          <button onClick={onClose} className="modal-close-btn">
            <X size={24} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body modal-body-large">
          <form onSubmit={handleSubmit}>
            {/* Error Message */}
            {errors.submit && (
              <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
                {errors.submit}
              </div>
            )}

            {/* Image Upload Section */}
            <div className="form-section">
              <label className="form-label">Pet Photo</label>
              <div className="image-upload-container">
                {preview && (
                  <div className="image-preview">
                    <img src={preview} alt="Preview" />
                  </div>
                )}
                <label className="image-upload-label">
                  <Upload size={20} />
                  <span>Click to upload new photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    hidden
                  />
                </label>
              </div>
              {errors.petImage && (
                <p className="text-red-600 text-sm mt-1">{errors.petImage}</p>
              )}
            </div>

            {/* Basic Information Grid */}
            <div className="form-section">
              <label className="form-label">Basic Information</label>
              <div className="form-grid">
                <div className="form-group">
                  <label className="input-label">Pet Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g., Buddy"
                    className={`form-input ${errors.name ? 'border-red-500' : ''}`}
                  />
                  {errors.name && (
                    <p className="text-red-600 text-sm mt-1">{errors.name}</p>
                  )}
                </div>

                <div className="form-group">
                  <label className="input-label">Type *</label>
                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    className="form-input"
                  >
                    <option value="dog">🐕 Dog</option>
                    <option value="cat">🐈 Cat</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="input-label">Breed</label>
                  <input
                    type="text"
                    name="species"
                    value={formData.species}
                    onChange={handleInputChange}
                    placeholder="e.g., Golden Retriever"
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="input-label">Birth Year *</label>
                  <input
                    type="number"
                    name="birthYear"
                    value={formData.birthYear}
                    onChange={handleInputChange}
                    min="1990"
                    max={new Date().getFullYear()}
                    className={`form-input ${errors.birthYear ? 'border-red-500' : ''}`}
                  />
                  {errors.birthYear && (
                    <p className="text-red-600 text-sm mt-1">{errors.birthYear}</p>
                  )}
                </div>

                <div className="form-group">
                  <label className="input-label">Weight (kg) *</label>
                  <input
                    type="number"
                    name="weight"
                    value={formData.weight}
                    onChange={handleInputChange}
                    step="0.1"
                    min="0"
                    placeholder="0.0"
                    className={`form-input ${errors.weight ? 'border-red-500' : ''}`}
                  />
                  {errors.weight && (
                    <p className="text-red-600 text-sm mt-1">{errors.weight}</p>
                  )}
                </div>

                <div className="form-group">
                  <label className="input-label">Gender</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleInputChange}
                    className="form-input"
                  >
                    <option value="unknown">Not specified</option>
                    <option value="male">♂ Male</option>
                    <option value="female">♀ Female</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="input-label">Color</label>
                  <input
                    type="text"
                    name="color"
                    value={formData.color}
                    onChange={handleInputChange}
                    placeholder="e.g., Brown, White, Golden"
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="input-label">Zone</label>
                  <select
                    name="zone"
                    value={formData.zone}
                    onChange={handleInputChange}
                    className="form-input"
                  >
                    <option value="">No Zone Assigned</option>
                    {availableZones
                      .filter(zone => zone.petTypes.includes(formData.type))
                      .map((zone) => (
                        <option key={zone._id} value={zone.zoneName}>
                          {zone.zoneName} ({zone.availableSlots} slots available)
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Health Information */}
            <div className="form-section">
              <label className="form-label">Health Information</label>
              <div className="form-group">
                <label className="input-label">Health Notes</label>
                <textarea
                  name="healthNotes"
                  value={formData.healthNotes}
                  onChange={handleInputChange}
                  placeholder="Any medical history or health concerns..."
                  rows="3"
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="input-label">Allergies (comma-separated)</label>
                <input
                  type="text"
                  name="allergies"
                  value={formData.allergies}
                  onChange={handleInputChange}
                  placeholder="e.g., Chicken, Dairy, Wheat"
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="input-label">Special Needs</label>
                <textarea
                  name="specialNeeds"
                  value={formData.specialNeeds}
                  onChange={handleInputChange}
                  placeholder="Any special care requirements..."
                  rows="3"
                  className="form-input"
                />
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button onClick={onClose} className="btn btn-secondary-large">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="btn btn-primary-large"
          >
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditPetModal;
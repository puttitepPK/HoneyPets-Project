import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useUser } from "../../contexts/UserContext";
import {
  Search,
  Filter,
  Eye,
  Edit,
  Trash2,
  Download,
  Syringe,
  AlertCircle,
  CheckCircle,
  Clock, 
} from "lucide-react";
import "./PetManagement.css";
import ViewDetailsModal from "./modals/ViewDetailsModal";
import EditPetModal from "./modals/EditPetModal";
import VaccineManagementModal from "./modals/VaccineManagementModal";
import ConfirmationDialog from "./modals/ConfirmationDialog";
import Toast from "./components/Toast";
import { useSocket } from "../../hooks/useSocket";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const getVaccineSummary = (vaccineStatusInfo = {}) => {
  if (!vaccineStatusInfo || typeof vaccineStatusInfo !== 'object') {
    return {
      tone: "neutral",
      label: "Not Administered",
      completed: 0,
      pending: 0,
      notAdministered: 7,
    };
  }

  // Count vaccines by status
  const statusCounts = {
    completed: 0,
    pending: 0,
    notAdministered: 0,
  };

  // All possible vaccine codes
  const vaccineCodes = ['VA', 'VB', 'VC', 'VD', 'VE', 'VF', 'VG'];

  vaccineCodes.forEach(code => {
    const vaccine = vaccineStatusInfo[code];
    if (vaccine && vaccine.status) {
      statusCounts[vaccine.status] = (statusCounts[vaccine.status] || 0) + 1;
    } else {
      statusCounts.notAdministered++;
    }
  });

  const { completed, pending, notAdministered } = statusCounts;

  // Determine the overall status and label
  if (completed > 0 && pending === 0 && notAdministered === 0) {
    return {
      tone: "success",
      label: "All Completed",
      completed,
      pending,
      notAdministered,
    };
  }

  if (pending > 0) {
    return {
      tone: "warning",
      label: `${pending} Pending${completed > 0 ? `, ${completed} Done` : ''}`,
      completed,
      pending,
      notAdministered,
    };
  }

  if (completed > 0) {
    return {
      tone: "success",
      label: `${completed} Completed${notAdministered > 0 ? `, ${notAdministered} Pending` : ''}`,
      completed,
      pending,
      notAdministered,
    };
  }

  return {
    tone: "neutral",
    label: "Not Administered",
    completed,
    pending,
    notAdministered,
  };
};

const VaccineStatusBadge = ({ summary }) => {
  const tone = summary?.tone || "neutral";
  const label = summary?.label || "Not Administered";

  if (tone === "success") {
    return (
      <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-medium">
        <CheckCircle size={14} /> {label}
      </div>
    );
  }

  if (tone === "warning") {
    return (
      <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-yellow-100 text-yellow-700 text-xs font-medium">
        <Clock size={14} /> {label}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-medium">
      <AlertCircle size={14} /> {label}
    </div>
  );
};

const PetManagement = () => {
  const { user } = useUser();
  const userId = user?._id || user?.id;
  const { socket } = useSocket(userId);

  const [pets, setPets] = useState([]);
  const [filteredPets, setFilteredPets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeBookings, setActiveBookings] = useState({}); // Store active bookings by petId

  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const [selectedPet, setSelectedPet] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showVaccineModal, setShowVaccineModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [petToDelete, setPetToDelete] = useState(null);

  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }, []);



  const fetchActiveBookings = useCallback(async (petIds) => {
    try {
      const token = localStorage.getItem("token");
      
      const response = await axios.get(`${API_BASE_URL}/api/bookings?status=confirmed,checked-in`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        const bookings = response.data.data.bookings || [];
        
        const bookingMap = {};
        bookings.forEach(booking => {
          if (booking.pet && booking.pet._id) {
            bookingMap[booking.pet._id] = booking;
          }
        });
        
        setActiveBookings(bookingMap);
      }
    } catch (err) {
      console.error("Error fetching active bookings:", err);
    }
  }, []);

  const fetchPets = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");

      const response = await axios.get(`${API_BASE_URL}/api/pets`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        const allPets = response.data.data.pets || [];
        const approvedPets = allPets.filter(
          (pet) =>
            (pet.status === "approved" ||
            pet.status === "approved_with_vaccine_required") &&
            pet.isActive !== false
        );
        setPets(approvedPets);
        
        fetchActiveBookings(approvedPets.map(p => p._id));
      }
    } catch (err) {
      console.error("Error fetching pets:", err);
      setError("Failed to fetch pets. Please try again.");
      showToast("error", "Failed to load pets");
    } finally {
      setLoading(false);
    }
  }, [showToast, fetchActiveBookings]);

  const clearCheckedOutPets = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API_BASE_URL}/api/pets/clear-checked-out`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        const clearedCount = response.data.data.clearedCount;
        if (clearedCount > 0) {
          setPets((prev) => prev.filter((pet) => pet.isActive !== false));
          showToast("success", `Archived ${clearedCount} checked-out pet(s)`);
        } else {
          showToast("info", "No checked-out pets to clear");
        }
      }
    } catch (err) {
      console.error("Error clearing checked-out pets:", err);
      showToast("error", "Failed to clear checked-out pets");
    }
  }, [showToast]);

  useEffect(() => {
    fetchPets();
  }, [fetchPets]);

  const updatePetInState = useCallback((updatedPet) => {
    if (!updatedPet) return;

    setPets((prev) => {
      const exists = prev.some((item) => item._id === updatedPet._id);
      if (!exists) {
        if (
          updatedPet.status !== "approved" &&
          updatedPet.status !== "approved_with_vaccine_required"
        ) {
          return prev;
        }
        return [updatedPet, ...prev];
      }
      return prev.map((item) =>
        item._id === updatedPet._id ? updatedPet : item
      );
    });

    setSelectedPet((prev) =>
      prev?._id === updatedPet._id ? updatedPet : prev
    );
  }, []);

  useEffect(() => {
    if (!socket) return;

    const handlePetEvent = ({ event, payload }) => {
      const data = payload?.pet;
      if (!data) {
        return;
      }
      if (
        data.status &&
        data.status !== "approved" &&
        data.status !== "approved_with_vaccine_required"
      ) {
        setPets((prev) => prev.filter((item) => item._id !== data._id));
        return;
      }
      updatePetInState(data);
    };

    const handlePetsArchived = ({ payload }) => {
      if (payload?.count > 0) {
        setPets((prev) => prev.filter((pet) => pet.isActive !== false));
      }
    };

    socket.on("pet:update", handlePetEvent);
    socket.on("pets-archived", handlePetsArchived);
    return () => {
      socket.off("pet:update", handlePetEvent);
      socket.off("pets-archived", handlePetsArchived);
    };
  }, [socket, updatePetInState]);

  useEffect(() => {
    let result = pets;

    if (filterType !== "all") {
      result = result.filter((pet) => pet.type === filterType);
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (pet) =>
          pet.name.toLowerCase().includes(term) ||
          (pet.owner?.displayName &&
            pet.owner.displayName.toLowerCase().includes(term)) ||
          (pet.owner?.username &&
            pet.owner.username.toLowerCase().includes(term)) ||
          (pet.owner?.email && pet.owner.email.toLowerCase().includes(term)) ||
          (pet.species && pet.species.toLowerCase().includes(term))
      );
    }

    setFilteredPets(result);
    setCurrentPage(1);
  }, [pets, searchTerm, filterType]);

  const paginatedPets = filteredPets.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const totalPages = Math.ceil(filteredPets.length / itemsPerPage);

  const stats = useMemo(() => {
    return {
      total: pets.length,
      dogs: pets.filter((p) => p.type === "dog").length,
      cats: pets.filter((p) => p.type === "cat").length,
      vaccinated: pets.filter((p) => {
        if (!p.vaccineStatusInfo) return false;
        return Object.values(p.vaccineStatusInfo).some(vaccine =>
          vaccine && vaccine.status === 'completed'
        );
      }).length,
    };
  }, [pets]);

  const handleViewDetails = (pet) => {
    setSelectedPet(pet);
    setShowViewModal(true);
  };

  const handleEdit = (pet) => {
    setSelectedPet(pet);
    setShowEditModal(true);
  };

  const handleVaccineManagement = (pet) => {
    setSelectedPet(pet);
    setShowVaccineModal(true);
  };

  const handleDeleteClick = (pet) => {
    setPetToDelete(pet);
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    if (!petToDelete) return;

    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${API_BASE_URL}/api/pets/${petToDelete._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      showToast("success", "Pet deleted successfully");
      setPets((prev) => prev.filter((p) => p._id !== petToDelete._id));
      setShowDeleteConfirm(false);
      setPetToDelete(null);
    } catch (err) {
      console.error("Error deleting pet:", err);
      showToast("error", "Failed to delete pet");
    }
  };

  const handlePetUpdate = (updatedPet) => {
    updatePetInState(updatedPet);
    setShowEditModal(false);
    showToast("success", "Pet updated successfully");
  };

  const handleVaccineSave = useCallback(
    async (petId, vaccineData) => {
      const token = localStorage.getItem("token");
      const vaccineCodes = ["VA", "VB", "VC", "VD", "VE", "VF", "VG"];
      const normalizedTypes = vaccineCodes.reduce((acc, code) => {
        acc[code] = Boolean(vaccineData?.types?.[code]);
        return acc;
      }, {});

      const adminInfoPayload = {
        status: vaccineData?.status || "OK",
        date: vaccineData?.date || "",
        types: normalizedTypes,
        confirmedVaccines: normalizedTypes,
      };

      if (userId) {
        adminInfoPayload.filledBy = userId;
        adminInfoPayload.filledAt = new Date().toISOString();
      }

      try {
        const response = await axios.put(
          `${API_BASE_URL}/api/pets/${petId}`,
          { adminVaccineInfo: adminInfoPayload },
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (!response.data.success) {
          throw new Error(response.data.message || "Failed to update vaccines");
        }

        const updatedPet = response.data.data.pet;
        updatePetInState(updatedPet);
        showToast("success", "Vaccines updated successfully");
        return updatedPet;
      } catch (error) {
        const message =
          error.response?.data?.message ||
          error.message ||
          "Failed to update vaccines";
        showToast("error", message);
        throw new Error(message);
      }
    },
    [showToast, updatePetInState, userId]
  );

  const handleExportCSV = () => {
    const headers = [
      "Pet Name",
      "Type",
      "Breed",
      "Age",
      "Weight",
      "Zone",
      "Owner",
      "Email",
      "Phone",
      "Vaccination Status",
    ];
    const rows = filteredPets.map((pet) => {
      const age = new Date().getFullYear() - pet.birthYear;
      const summary = getVaccineSummary(pet.vaccineStatusInfo);
      const activeBooking = activeBookings[pet._id];
      const zoneName = activeBooking?.zone?.zoneName || "-";
      return [
        pet.name,
        pet.type,
        pet.species || "-",
        age,
        pet.weight || "-",
        zoneName,
        pet.owner?.displayName || "-",
        pet.owner?.email || "-",
        pet.owner?.phone || "-",
        summary.label,
      ];
    });

    const csv = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pets_export_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    showToast("success", "Data exported successfully");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading pets...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pet-management-container">
      {toast && <Toast type={toast.type} message={toast.message} />}

      <div className="pet-management-header">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">
            🐾 Pet Management
          </h1>
          <p className="text-gray-600 mt-1">Manage all pets in the system</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon bg-blue-100">🐾</div>
          <div>
            <p className="stat-label">จำนวนสัตว์เลี้ยง</p>
            <p className="stat-value">{stats.total}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-yellow-100">🐕</div>
          <div>
            <p className="stat-label">หมา</p>
            <p className="stat-value">{stats.dogs}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-orange-100">🐈</div>
          <div>
            <p className="stat-label">แมว</p>
            <p className="stat-value">{stats.cats}</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-green-100">✓</div>
          <div>
            <p className="stat-label">ได้รับวัคซีนแล้ว</p>
            <p className="stat-value">{stats.vaccinated}</p>
          </div>
        </div>
      </div>

      <div className="search-filter-container">
        <div className="search-box">
          <Search size={20} className="search-icon" />
          <input
            type="text"
            placeholder="Search by pet name, owner, email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="filter-controls">
          <div className="filter-group">
            <Filter size={18} className="filter-icon" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Types</option>
              <option value="dog">🐕 Dogs</option>
              <option value="cat">🐈 Cats</option>
            </select>
          </div>

          <button
            onClick={clearCheckedOutPets}
            className="btn-export"
            title="Clear checked-out pets"
            style={{ marginRight: "10px", backgroundColor: "#ff6b6b", color: "white" }}
          >
            🗑️ Clear Checked-Out
          </button>

          {/* <button
            onClick={handleExportCSV}
            className="btn-export"
            title="Export to CSV"
          >
            <Download size={18} /> Export
          </button> */}
        </div>
      </div>

      {error && (
        <div className="error-message">
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      {filteredPets.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🐾</div>
          <p className="empty-text">No pets found</p>
          <p className="empty-subtext">Try adjusting your search filters</p>
        </div>
      ) : (
        <>
          <div className="pets-grid">
            {paginatedPets.map((pet) => {
              const vaccineSummary = getVaccineSummary(pet.vaccineStatusInfo);
              const activeBooking = activeBookings[pet._id];
              const zoneName = activeBooking?.zone?.zoneName;

              return (
                <div key={pet._id} className="pet-card">
                  <div className="pet-card-image">
                    {pet.petImage ? (
                      <img src={pet.petImage} alt={pet.name} />
                    ) : (
                      <div className="placeholder-image">
                        {pet.type === "dog" ? "🐕" : "🐈"}
                      </div>
                    )}
                    <VaccineStatusBadge summary={vaccineSummary} />
                  </div>

                  <div className="pet-card-content">
                    <h3 className="pet-name">{pet.name}</h3>
                    <p className="pet-type">
                      {pet.type === "dog" ? "🐕 Dog" : "🐈 Cat"}
                      {pet.species && ` • ${pet.species}`}
                    </p>

                    <div className="pet-details">
                      <span className="detail-badge">
                        {new Date().getFullYear() - pet.birthYear} years old
                      </span>
                      <span className="detail-badge">{pet.weight} kg</span>
                      {zoneName && (
                        <span className="detail-badge zone-badge" style={{
                          backgroundColor: '#f0fdf4',
                          color: '#15803d',
                          border: '1px solid #86efac'
                        }}>
                          🏨 {zoneName}
                        </span>
                      )}
                    </div>

                    <div className="owner-info">
                      <p className="owner-label">Owner:</p>
                      <p className="owner-name">
                        {pet.owner?.displayName || pet.owner?.username}
                      </p>
                      {pet.owner?.email && (
                        <p className="owner-email">{pet.owner.email}</p>
                      )}
                    </div>

                    <div className="action-buttons">
                      <button
                        onClick={() => handleViewDetails(pet)}
                        className="btn btn-primary"
                        title="View Details"
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        onClick={() => handleEdit(pet)}
                        className="btn btn-secondary"
                        title="Edit Pet"
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => handleVaccineManagement(pet)}
                        className="btn btn-vaccine"
                        title="Manage Vaccines"
                      >
                        <Syringe size={16} />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(pet)}
                        className="btn btn-danger"
                        title="Delete Pet"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="pagination-container">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="pagination-btn"
              >
                ← Previous
              </button>

              <div className="pagination-info">
                Page {currentPage} of {totalPages}
                {filteredPets.length > 0 && (
                  <span>
                    {" "}
                    • Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                    {Math.min(currentPage * itemsPerPage, filteredPets.length)}{" "}
                    of {filteredPets.length}
                  </span>
                )}
              </div>

              <button
                onClick={() =>
                  setCurrentPage(Math.min(totalPages, currentPage + 1))
                }
                disabled={currentPage === totalPages}
                className="pagination-btn"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {showViewModal && selectedPet && (
        <ViewDetailsModal
          pet={selectedPet}
          onClose={() => setShowViewModal(false)}
        />
      )}

      {showEditModal && selectedPet && (
        <EditPetModal
          pet={selectedPet}
          onClose={() => setShowEditModal(false)}
          onUpdate={handlePetUpdate}
          userRole={user?.role}
        />
      )}

      {showVaccineModal && selectedPet && (
        <VaccineManagementModal
          pet={selectedPet}
          onClose={() => setShowVaccineModal(false)}
          onSave={handleVaccineSave}
        />
      )}

      {showDeleteConfirm && (
        <ConfirmationDialog
          title="Delete Pet"
          message={`Are you sure you want to delete ${petToDelete?.name}? This action cannot be undone.`}
          confirmText="Delete"
          cancelText="Cancel"
          isDangerous={true}
          onConfirm={handleConfirmDelete}
          onCancel={() => {
            setShowDeleteConfirm(false);
            setPetToDelete(null);
          }}
        />
      )}
    </div>
  );
};

export default PetManagement;

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { io } from "socket.io-client";
import SharedHeader from "../../components/SharedHeader";
import CountdownTimer from './CountdownTimer';
import BookingModal from "./BookingModal";
import PaymentModal from "./PaymentModal";
import CancellationConfirmModal from "./CancellationConfirmModal";
import "./YourPets.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";
 
const PET_STATUS_DETAILS = {
  กิน: { icon: "🍖", label: "กำลังกิน", message: "สัตว์เลี้ยงของคุณกำลังกินอาหารอยู่" },
  เล่น: { icon: "🎾", label: "กำลังเล่น", message: "สัตว์เลี้ยงของคุณกำลังเล่นอยู่" },
  นอน: { icon: "😴", label: "กำลังนอน", message: "สัตว์เลี้ยงของคุณกำลังนอนหลับอยู่" },
  อาบน้ำ: { icon: "🛁", label: "กำลังอาบน้ำ", message: "สัตว์เลี้ยงของคุณกำลังอาบน้ำอยู่" },
  เดิน: { icon: "🚶", label: "กำลังเดินเล่น", message: "สัตว์เลี้ยงของคุณกำลังเดินเล่นอยู่" }
};

const PET_STATUS_COLORS = {
  กิน: { background: "#fef3c7", color: "#92400e", border: "#fbbf24" },
  เล่น: { background: "#dbeafe", color: "#1d4ed8", border: "#93c5fd" },
  นอน: { background: "#ede9fe", color: "#6b21a8", border: "#c4b5fd" },
  อาบน้ำ: { background: "#ccfbf1", color: "#0f766e", border: "#5eead4" },
  เดิน: { background: "#dcfce7", color: "#15803d", border: "#86efac" }
};

const ACTIVE_BOOKING_STATUSES = ["pending", "confirmed", "checked-in"];

const getRefundBaseAmount = (booking) => {
  if (!booking) {
    return 0;
  }
  if (typeof booking.finalPrice === "number" && !Number.isNaN(booking.finalPrice)) {
    return booking.finalPrice;
  }
  if (
    booking.payment &&
    typeof booking.payment === "object" &&
    typeof booking.payment.amount === "number" &&
    !Number.isNaN(booking.payment.amount)
  ) {
    return booking.payment.amount;
  }
  if (typeof booking.totalPrice === "number" && !Number.isNaN(booking.totalPrice)) {
    return booking.totalPrice;
  }
  return 0;
};

const formatStatusTime = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
};

const getRelativeStatusTime = (value) => {
  if (!value) return "-";
  const target = new Date(value).getTime();
  if (Number.isNaN(target)) return "-";
  const diff = Date.now() - target;
  if (diff < 60000) return "ภายใน 1 นาที";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`;
  const days = Math.floor(hours / 24);
  return `${days} วันที่แล้ว`;
};

const YourPets = () => {
 
  const navigate = useNavigate();
  const [pets, setPets] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [archivedPets, setArchivedPets] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [warning, setWarning] = useState("");

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingPetId, setEditingPetId] = useState(null);
  const [isResubmitting, setIsResubmitting] = useState(false);

  // Booking info dropdown state
  const [expandedBooking, setExpandedBooking] = useState({});

  // Active booking summary dropdown state
  const [expandedBookingSummary, setExpandedBookingSummary] = useState({});

  // Booking modal state
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedPetForBooking, setSelectedPetForBooking] = useState(null);

  // Payment modal state
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingPaymentBooking, setPendingPaymentBooking] = useState(null);

  // Cancellation modal state
  const [showCancellationModal, setShowCancellationModal] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState(null);
  const [refundInfoForCancellation, setRefundInfoForCancellation] = useState(null);

  // Vaccination checkbox state
  const [vaccinationPreferences, setVaccinationPreferences] = useState({});

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    type: "dog",
    species: "",
    birthYear: new Date().getFullYear(),
    weight: "",
    color: "",
    gender: "unknown",
    healthNotes: "",
    allergies: "",
    specialNeeds: "",
  });

  const [petImage, setPetImage] = useState("");
  const [petImagePreview, setPetImagePreview] = useState("");
  const [vaccineImages, setVaccineImages] = useState([]);
  const [vaccinePreview, setVaccinePreview] = useState([]);
  const [zones, setZones] = useState({});
  const [zonesLoading, setZonesLoading] = useState({});
  const [socket, setSocket] = useState(null);
  const [scheduledDeletions, setScheduledDeletions] = useState({});
  const deletionTimersRef = useRef({});

  const scheduleDeletionNotice = useCallback((petId, deletionTime) => {
    if (!petId || !deletionTime) {
      return;
    }
    const targetTime = new Date(deletionTime).getTime();
    if (Number.isNaN(targetTime) || targetTime <= Date.now()) {
      if (deletionTimersRef.current[petId]) {
        clearTimeout(deletionTimersRef.current[petId]);
        delete deletionTimersRef.current[petId];
      }
      setScheduledDeletions((prev) => {
        if (!prev[petId]) {
          return prev;
        }
        const next = { ...prev };
        delete next[petId];
        if (Object.keys(next).length === 0) {
          setWarning("");
        }
        return next;
      });
      return;
    }
    setScheduledDeletions((prev) => ({
      ...prev,
      [petId]: deletionTime,
    }));
    if (deletionTimersRef.current[petId]) {
      clearTimeout(deletionTimersRef.current[petId]);
    }
    deletionTimersRef.current[petId] = setTimeout(() => {
      setScheduledDeletions((prev) => {
        const next = { ...prev };
        delete next[petId];
        if (Object.keys(next).length === 0) {
          setWarning("");
        }
        return next;
      });
      delete deletionTimersRef.current[petId];
    }, targetTime - Date.now());
  }, [setWarning]);

  // Fetch zone details
  const fetchZoneDetails = useCallback(async (zoneId) => {
    try {
      setZonesLoading(prev => ({
        ...prev,
        [zoneId]: true
      }));

      const token = localStorage.getItem("token");
      const response = await axios.get(`${API_BASE_URL}/api/zones/${zoneId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      
      if (response.data.success) {
        setZones(prev => ({
          ...prev,
          [zoneId]: response.data.data
        }));
      }
    } catch (error) {
      console.error("Error fetching zone details:", error);
    } finally {
      setZonesLoading(prev => ({
        ...prev,
        [zoneId]: false
      }));
    }
  }, []);

  // Helper: Find active booking for a pet
  const findPetBooking = useCallback((petId) => {
    if (!petId) {
      return null;
    }
    const fromBookings = bookings.find(
      booking => booking.pet?._id === petId && ACTIVE_BOOKING_STATUSES.includes(booking.status)
    );
    if (fromBookings) {
      return fromBookings;
    }
    const fromAllBookings = allBookings.find(
      booking => booking.pet?._id === petId && ACTIVE_BOOKING_STATUSES.includes(booking.status)
    );
    return fromAllBookings || null;
  }, [bookings, allBookings]);

  // Helper: Check if pet needs vaccination documents
  const needsVaccinationDocuments = useCallback((pet) => {
    // If pet has vaccine images, no need for notification
    if (pet.vaccineImages && pet.vaccineImages.length > 0) {
      return false;
    }

    // If pet has completed vaccinations in vaccineStatusInfo, no need for notification
    if (pet.vaccineStatusInfo) {
      const completedVaccines = Object.values(pet.vaccineStatusInfo).filter(v => v.status === 'completed').length;
      if (completedVaccines > 0) {
        return false;
      }
    }

    // If pet has confirmed vaccinations in adminVaccineInfo, no need for notification
    if (pet.adminVaccineInfo && pet.adminVaccineInfo.confirmedVaccines) {
      const confirmedVaccines = Object.values(pet.adminVaccineInfo.confirmedVaccines).filter(Boolean).length;
      if (confirmedVaccines > 0) {
        return false;
      }
    }

    // If pet has approved admin vaccine info with OK status, no need for notification
    if (pet.adminVaccineInfo && pet.adminVaccineInfo.status === 'OK') {
      return false;
    }

    // Check if pet has existing bookings with vaccination services
    const petBooking = findPetBooking(pet._id);
    if (petBooking && petBooking.services && petBooking.services.includes('Vaccination')) {
      return false; // Already booked with vaccination, no need for notification
    }

    return true;
  }, [findPetBooking]);

  // Fetch all pets
  const fetchPets = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/page/login");
        return;
      }

      const response = await axios.get(`${API_BASE_URL}/api/pets`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.data.success) {
        const petData = response.data.data.pets || [];
        setPets(petData);
        setArchivedPets(response.data.data.archivedPets || []);
        Object.values(deletionTimersRef.current).forEach(clearTimeout);
        deletionTimersRef.current = {};
        setScheduledDeletions({});
        let hasPendingDeletion = false;
        petData.forEach(pet => {
          if (pet.zone) {
            fetchZoneDetails(pet.zone);
          }
          if (pet.pendingDeletionAt) {
            const pendingDate = new Date(pet.pendingDeletionAt);
            if (!Number.isNaN(pendingDate.getTime()) && pendingDate.getTime() > Date.now()) {
              hasPendingDeletion = true;
              scheduleDeletionNotice(pet._id, pet.pendingDeletionAt);
            }
          }
        });
        if (hasPendingDeletion) {
          setWarning('ข้อมูลสัตว์เลี้ยงที่ท่านส่งคำขอจะถูกลบในอีก 10 นาที');
        } else {
          setWarning('');
        }
      }
    } catch (error) {
      console.error("Error fetching pets:", error);
      setArchivedPets([]);
      if (error.response?.status === 401) {
        navigate("/page/login");
      } else {
        setError("ไม่สามารถโหลดข้อมูลสัตว์เลี้ยงได้");
      }
    } finally {
      setLoading(false);
    }
  }, [navigate, fetchZoneDetails, scheduleDeletionNotice]);

  // Fetch user's confirmed bookings
  const fetchBookings = useCallback(async () => {
    try {
      setBookingsLoading(true);
      const token = localStorage.getItem("token");

      if (!token) {
        console.warn("No token found - booking data cannot be fetched");
        setBookingsLoading(false);
        return;
      }

      console.log("📋 Fetching bookings from:", `${API_BASE_URL}/api/bookings/my-bookings`);
      const response = await axios.get(`${API_BASE_URL}/api/bookings/my-bookings`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      console.log("✅ Bookings API Response:", response.data);

      if (response.data.success) {
        // Backend already filters for confirmed/checked-in, but keep this as safety net
        const approvedBookings = response.data.data.bookings || [];
        console.log("📦 Total bookings received:", approvedBookings.length);
        setBookings(approvedBookings);
      } else {
        console.warn("API returned success: false", response.data.message);
        setBookings([]);
      }
    } catch (error) {
      console.error("❌ Error fetching bookings:", error.response?.data || error.message);
      console.error("Full error:", error);
      // Show error to user
      if (error.response?.status === 401) {
        console.warn("Unauthorized - token may be expired");
      } else if (error.response?.status === 500) {
        setError("เซิร์ฟเวอร์เกิดข้อผิดพลาด โปรดลองใหม่อีกครั้ง");
      }
      setBookings([]);
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  // 🆕 Fetch all user bookings (including pending ones with payment status)
  const fetchAllBookings = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        console.warn("No token found - all bookings cannot be fetched");
        return;
      }

      console.log("📋 Fetching all bookings from:", `${API_BASE_URL}/api/bookings/all-bookings`);
      const response = await axios.get(`${API_BASE_URL}/api/bookings/all-bookings`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      console.log("✅ All Bookings API Response:", response.data);

      if (response.data.success) {
        const allUserBookings = response.data.data.bookings || [];
        console.log("📦 Total all bookings received:", allUserBookings.length);
        setAllBookings(allUserBookings);
      } else {
        console.warn("API returned success: false", response.data.message);
        setAllBookings([]);
      }
    } catch (error) {
      console.error("❌ Error fetching all bookings:", error.response?.data || error.message);
      setAllBookings([]);
    }
  }, []);

  // Setup Socket.IO connection for real-time booking updates
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    // Initialize Socket.IO connection
    const socketUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
    const socket = io(socketUrl, {
      auth: {
        token: token
      }
    });

    // Register user socket
    const resolveUserId = () => {
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        try {
          const parsed = JSON.parse(storedUser);
          return parsed?._id || parsed?.id || parsed?.userId || null;
        } catch (error) {
          return localStorage.getItem("userId");
        }
      }
      return localStorage.getItem("userId");
    };

    socket.on("connect", () => {
      const userId = resolveUserId();
      if (userId) {
        socket.emit("join", userId);
        socket.emit("authenticate", userId);
      }
      console.log("✅ Socket connected and user authenticated");
    });

    // Store socket instance for later use
    setSocket(socket);

    // 🎉 Listen for notifications
    socket.on("notification", (notification) => {
      if (notification.type === "booking_confirmed") {
        console.log("📬 Booking confirmation received:", notification);
        setSuccess(`✅ ${notification.message || 'การจองฝากได้รับการยืนยันแล้ว'}`);
        setTimeout(() => setSuccess(""), 5000);
        setTimeout(() => {
          fetchBookings();
          fetchAllBookings();
        }, 500);
      } else if (notification.type === "booking_rejected") {
        console.log("❌ Booking rejection received:", notification);
        setError(`❌ ${notification.message || 'การจองฝากถูกปฏิเสธ'}`);
        setTimeout(() => setError(""), 5000);
        setTimeout(() => {
          fetchBookings();
          fetchAllBookings();
        }, 500);
      } else if (notification.type === "vaccine_status_updated" ||
                 notification.type === "vaccine_recorded" ||
                 notification.type === "vaccine_confirmed") {
        console.log("💉 Vaccine status updated:", notification);
        setSuccess(`💉 ${notification.message || 'สถานะวัคซีนได้รับการอัพเดทแล้ว'}`);
        setTimeout(() => setSuccess(""), 5000);
        setTimeout(() => {
          fetchPets();
        }, 300);
      } else if (notification.type === "payment_completed") {
        console.log("💳 Payment notification received:", notification);
        setSuccess(`💳 ${notification.message || 'ชำระเงินสำเร็จ! กรุณารอการอนุมัติจากแอดมิน'}`);
        setTimeout(() => setSuccess(""), 5000);
        setTimeout(() => {
          fetchBookings();
          fetchAllBookings();
        }, 500);
      } else if (notification.type === "cancellation_approved") {
        console.log("✅ Cancellation approval received:", notification);
        setSuccess(notification.message || 'แอดมินได้อนุมัติคำขอยกเลิกจองแล้ว /คำขอถูกลบคำขอไปแล้ว');
        setTimeout(() => setSuccess(""), 5000);
        setTimeout(() => {
          fetchBookings();
          fetchAllBookings();
        }, 500);
      } else if (notification.type === "pet_deletion_scheduled") {
        console.log("⚠️ Pet deletion scheduled:", notification);
        const { petId, deletionTime } = notification;
        if (petId && deletionTime) {
          scheduleDeletionNotice(petId, deletionTime);
          setWarning(notification.message || 'ข้อมูลสัตว์เลี้ยงที่ท่านส่งคำขอจะถูกลบในอีก 10 นาที');
        }
      } else if (notification.type === "pet_deleted") {
        console.log("🗑️ Pet deletion completed:", notification);
        const { petId } = notification;
        if (petId && deletionTimersRef.current[petId]) {
          clearTimeout(deletionTimersRef.current[petId]);
          delete deletionTimersRef.current[petId];
        }
        if (petId) {
          setScheduledDeletions((prev) => {
            const next = { ...prev };
            delete next[petId];
            if (Object.keys(next).length === 0) {
              setWarning("");
            }
            return next;
          });
        }
        setSuccess(notification.message || 'ข้อมูลสัตว์เลี้ยงของท่านถูกลบออกจากระบบแล้ว');
        setTimeout(() => setSuccess(""), 5000);
        setTimeout(() => {
          fetchPets();
          fetchBookings();
          fetchAllBookings();
        }, 500);
      }
    });

    socket.on("notification", (notification) => {
      if (notification.type === 'payment_pending') {
        console.log("💰 Payment reminder received:", notification);
        setSuccess(`⏰ ${notification.message}`);
        setTimeout(() => setSuccess(""), 5000);
      }
    });

    // Cleanup on unmount
    return () => {
      socket.disconnect();
    };
  }, [fetchPets, fetchBookings, fetchAllBookings, scheduleDeletionNotice]);

  useEffect(() => {
    if (!socket) return;
    const handlePetUpdate = ({ event, payload }) => {
      if (event !== "pet-status-updated" || !payload?.bookingId) {
        return;
      }
      setBookings((prev) =>
        prev.map((booking) =>
          booking._id === payload.bookingId
            ? {
                ...booking,
                petStatus: payload.petStatus || null,
                status: payload.status || booking.status,
                zone: payload.zone || booking.zone,
                pet: payload.pet || booking.pet,
              }
            : booking
        )
      );
      setAllBookings((prev) =>
        prev.map((booking) =>
          booking._id === payload.bookingId
            ? {
                ...booking,
                petStatus: payload.petStatus || null,
                status: payload.status || booking.status,
                zone: payload.zone || booking.zone,
                pet: payload.pet || booking.pet,
              }
            : booking
        )
      );
    };
    socket.on("pet:update", handlePetUpdate);
    return () => {
      socket.off("pet:update", handlePetUpdate);
    };
  }, [socket]);

  useEffect(() => {
    const timers = deletionTimersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  // Fetch pets and bookings on component mount
  useEffect(() => {
    fetchPets();
    fetchBookings();
    fetchAllBookings();
  }, [fetchPets, fetchBookings, fetchAllBookings, scheduleDeletionNotice]);

  // Helper: Find pending booking for a pet (for payment button)
  const findPendingBooking = useCallback((petId) => {
    return allBookings.find(booking => 
      booking.pet?._id === petId &&
      booking.status === 'pending' &&
      booking.paymentStatus === 'pending'
    );
  }, [allBookings]);

  const getBookingStatusMessage = useCallback((booking) => {
    if (!booking) return null;

    if (booking.status === 'pending' && booking.paymentStatus === 'paid') {
      return '💳 จ่ายแล้ว รอการอนุมัติ';
    }

    if (booking.status === 'confirmed') {
      return '✅ ได้รับการอนุมัติ';
    }

    if (booking.status === 'pending') {
      return '🔵 รอดำเนินการ';
    }

    if (booking.status === 'rejected') {
      return '❌ ปฏิเสธ';
    }

    return booking.status;
  }, []);

  // Open modal for adding new pet
  const openModal = () => {
    resetForm();
    setIsEditMode(false);
    setEditingPetId(null);
    setShowModal(true);
  };

  // Open modal for editing pet
  const openEditModal = (pet) => {
    setFormData({
      name: pet.name || "",
      type: pet.type || "dog",
      species: pet.species || "",
      birthYear: pet.birthYear || new Date().getFullYear(),
      weight: pet.weight || "",
      color: pet.color || "",
      gender: pet.gender || "unknown",
      healthNotes: pet.healthNotes || "",
      allergies: pet.allergies ? pet.allergies.join(", ") : "",
      specialNeeds: pet.specialNeeds || "",
    });
    setPetImage(pet.petImage || "");
    setPetImagePreview(pet.petImage || "");
    setVaccineImages(pet.vaccineImages || []);
    setVaccinePreview(pet.vaccineImages || []);
    setIsEditMode(true);
    setEditingPetId(pet._id);
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  // Close modal
  const closeModal = () => {
    setShowModal(false);
    resetForm();
    setIsEditMode(false);
    setEditingPetId(null);
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      name: "",
      type: "dog",
      species: "",
      birthYear: new Date().getFullYear(),
      weight: "",
      color: "",
      gender: "unknown",
      healthNotes: "",
      allergies: "",
      specialNeeds: "",
    });
    setPetImage("");
    setPetImagePreview("");
    setVaccineImages([]);
    setVaccinePreview([]);
    setError("");
    setSuccess("");
    
    // Clear all file inputs
    const fileInputs = document.querySelectorAll('input[type="file"]');
    fileInputs.forEach(input => input.value = '');
  };

  // Handle input change
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Convert image to base64
  const convertToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = (error) => reject(error);
    });
  };

  // Handle pet image upload
  const handlePetImageChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError("ขนาดไฟล์รูปภาพต้องไม่เกิน 5MB");
        e.target.value = ''; // Clear the input
        return;
      }

      if (!file.type.startsWith("image/")) {
        setError("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
        e.target.value = ''; // Clear the input
        return;
      }

      try {
        const base64 = await convertToBase64(file);
        setPetImage(base64);
        setPetImagePreview(URL.createObjectURL(file));
        setError("");
        e.target.value = ''; // Clear the input for re-upload capability
      } catch (error) {
        console.error("Error converting image:", error);
        setError("เกิดข้อผิดพลาดในการอัพโหลดรูปภาพ");
        e.target.value = ''; // Clear the input
      }
    }
  };

  // Handle vaccine document upload
  const handleVaccineDocChange = async (e) => {
    const files = Array.from(e.target.files);
    
    if (files.length === 0) return;

    // Check if adding these files would exceed the limit
    const remainingSlots = 5 - vaccineImages.length;
    if (files.length > remainingSlots) {
      setError(`คุณสามารถเพิ่มได้อีกเพียง ${remainingSlots} ไฟล์เท่านั้น`);
      e.target.value = ''; // Clear the input
      return;
    }

    // Validate all files before processing
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        setError(`ไฟล์ ${file.name} มีขนาดเกิน 5MB`);
        e.target.value = ''; // Clear the input
        return;
      }

      if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
        setError(`ไฟล์ ${file.name} ไม่ใช่รูปภาพหรือ PDF`);
        e.target.value = ''; // Clear the input
        return;
      }
    }

    // Process all valid files
    try {
      const newDocuments = [];
      const newPreviews = [];

      for (const file of files) {
        const base64 = await convertToBase64(file);
        newDocuments.push(base64);
        
        if (file.type === "application/pdf") {
          newPreviews.push(file.name); // Store filename for PDF
        } else {
          newPreviews.push(URL.createObjectURL(file));
        }
      }

      setVaccineImages((prev) => [...prev, ...newDocuments]);
      setVaccinePreview((prev) => [...prev, ...newPreviews]);
      setError("");
      
      // Clear the input so the same files can be selected again if needed
      e.target.value = '';
    } catch (error) {
      console.error("Error converting documents:", error);
      setError("เกิดข้อผิดพลาดในการอัพโหลดเอกสาร");
      e.target.value = ''; // Clear the input
    }
  };

  // Validate form
  const validateForm = () => {
    if (!formData.name.trim()) {
      setError("กรุณากรอกชื่อสัตว์เลี้ยง");
      return false;
    }

    if (!formData.weight || formData.weight <= 0) {
      setError("กรุณากรอกน้ำหนักที่ถูกต้อง");
      return false;
    }

    if (
      !formData.birthYear ||
      formData.birthYear < 1900 ||
      formData.birthYear > new Date().getFullYear()
    ) {
      setError("กรุณากรอกปีเกิดที่ถูกต้อง");
      return false;
    }

    return true;
  };

  // Handle form submit (both add and edit)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!validateForm()) {
      return;
    }

    setModalLoading(true);

    try {
      const allergiesArray = formData.allergies
        ? formData.allergies
            .split(",")
            .map((item) => item.trim())
            .filter((item) => item)
        : [];

      const petData = {
        name: formData.name.trim(),
        type: formData.type,
        species: formData.species.trim(),
        birthYear: parseInt(formData.birthYear),
        weight: parseFloat(formData.weight),
        color: formData.color.trim(),
        gender: formData.gender,
        petImage: petImage,
        vaccineImages: vaccineImages.length > 0 ? vaccineImages : [],
        healthNotes: formData.healthNotes.trim(),
        allergies: allergiesArray,
        specialNeeds: formData.specialNeeds.trim(),
        adminVaccineInfo: {
          status: "pending",
          date: "",
          types: {
            VA: false,
            VB: false,
            VC: false,
            VD: false,
            VE: false,
            VF: false,
            VG: false,
          },
        },
      };

      // Log the data being sent for debugging
      console.log("📤 Sending pet data:", {
        ...petData,
        petImage: petImage ? `[${petImage.substring(0, 50)}...]` : 'none',
        vaccineImages: vaccineImages.length > 0 ? `${vaccineImages.length} image(s)` : 'none'
      });

      const token = localStorage.getItem("token");
      let response;

      if (isEditMode && editingPetId) {
        // Update existing pet
        response = await axios.put(
          `${API_BASE_URL}/api/pets/${editingPetId}`,
          petData,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );

        if (response.data.success) {
          setSuccess("อัพเดตข้อมูลสัตว์เลี้ยงสำเร็จ! ✨");
          setTimeout(() => {
            closeModal();
            fetchPets();
          }, 1500);
        }
      } else {
        // Add new pet
        response = await axios.post(`${API_BASE_URL}/api/pets`, petData, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        if (response.data.success) {
          setSuccess("เพิ่มข้อมูลสัตว์เลี้ยงสำเร็จ! 🎉");

          setTimeout(() => {
            closeModal();
            fetchPets();
          }, 1500);
        }
      }
    } catch (error) {
      console.error("Error saving pet:", error);

      if (error.response?.data?.message) {
        setError(error.response.data.message);
      } else if (error.response?.status === 401) {
        setError("กรุณาเข้าสู่ระบบใหม่อีกครั้ง");
        setTimeout(() => {
          closeModal();
          navigate("/page/login");
        }, 2000);
      } else {
        setError(
          isEditMode
            ? "เกิดข้อผิดพลาดในการอัพเดตข้อมูล กรุณาลองใหม่อีกครั้ง"
            : "เกิดข้อผิดพลาดในการเพิ่มข้อมูล กรุณาลองใหม่อีกครั้ง"
        );
      }
    } finally {
      setModalLoading(false);
    }
  };

  // Calculate age
  const calculateAge = (birthYear) => {
    if (!birthYear) return 0;
    const currentYear = new Date().getFullYear();
    return currentYear - parseInt(birthYear);
  };

  // 🆕 Get vaccine status summary
  const getVaccineStatusSummary = (pet) => {
    if (!pet.vaccineStatusInfo) return null;

    const statusCounts = {
      completed: 0,
      pending: 0,
      'not-administered': 0
    };

    Object.values(pet.vaccineStatusInfo).forEach(vaccineStatus => {
      if (vaccineStatus && vaccineStatus.status) {
        statusCounts[vaccineStatus.status]++;
      }
    });

    return statusCounts;
  };

  // Toggle booking info dropdown
  const toggleBooking = (petId) => {
    setExpandedBooking((prev) => ({
      ...prev,
      [petId]: !prev[petId],
    }));
  };

  // Toggle active booking summary dropdown
  const toggleBookingSummary = (petId) => {
    setExpandedBookingSummary((prev) => ({
      ...prev,
      [petId]: !prev[petId],
    }));
  };

  // Delete pet
  const handleDeletePet = async (petId, petName) => {
    if (!window.confirm(`คุณแน่ใจหรือไม่ที่จะลบ ${petName}?`)) {
      return;
    }

    try {
      const token = localStorage.getItem("token");
      const response = await axios.delete(`${API_BASE_URL}/api/pets/${petId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data.success) {
        setSuccess(`ลบ ${petName} สำเร็จ`);
        fetchPets();
        setTimeout(() => setSuccess(""), 3000);
      }
    } catch (error) {
      console.error("Error deleting pet:", error);
      setError("ไม่สามารถลบสัตว์เลี้ยงได้");
      setTimeout(() => setError(""), 3000);
    }
  };

  // Handle resubmit rejected pet
  const handleResubmitPet = async (petId, petName) => {
    if (!window.confirm(`ส่งข้อมูล ${petName} ใหม่เพื่อตรวจสอบหรือไม่?`)) {
      return;
    }

    try {
      setIsResubmitting(true);
      const token = localStorage.getItem("token");
      const response = await axios.put(
        `${API_BASE_URL}/api/pets/${petId}/resubmit`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data.success) {
        setSuccess(`ส่งข้อมูล ${petName} ใหม่สำเร็จ! รอการตรวจสอบ`);
        fetchPets();
        setTimeout(() => setSuccess(""), 3000);
      }
    } catch (error) {
      console.error("Error resubmitting pet:", error);
      if (error.response?.data?.message) {
        setError(error.response.data.message);
      } else {
        setError("ไม่สามารถส่งข้อมูลใหม่ได้ กรุณาลองใหม่อีกครั้ง");
      }
      setTimeout(() => setError(""), 3000);
    } finally {
      setIsResubmitting(false);
    }
  };

  // Open booking modal
  const openBookingModal = (pet) => {
    setSelectedPetForBooking(pet);
    setShowBookingModal(true);
  };

  // Close booking modal
  const closeBookingModal = () => {
    setShowBookingModal(false);
    setSelectedPetForBooking(null);
  };

  // Handle booking success - Trigger payment flow
  const handleBookingSuccess = (bookingData) => {
    // 🆕 Set up payment flow with new booking data
    setPendingPaymentBooking(bookingData);
    
    // Show success message
    setSuccess("✅ การจองสำเร็จ! ระบบกำลังเตรียมหน้าชำระเงิน...");

    // Clear vaccination preference for the pet after successful booking
    setVaccinationPreferences((prev) => ({
      ...prev,
      [selectedPetForBooking._id]: false,
    }));

    // Close booking modal and refresh pets
    setShowBookingModal(false);
    setSelectedPetForBooking(null);
    
    // 🆕 Auto-open payment modal after short delay to allow user to see success message
    setTimeout(() => {
      setShowPaymentModal(true);
      setSuccess("💳 กรุณาเลือกวิธีการชำระเงิน");
      fetchPets(); // Refresh pets list
    }, 1500);
  };

  // Open payment modal
  const openPaymentModal = () => {
    setShowPaymentModal(true);
  };

  // Close payment modal
  const closePaymentModal = () => {
    setShowPaymentModal(false);
  };

  // Handle payment completion
  const handlePaymentComplete = async () => {
    if (!pendingPaymentBooking) return;

    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(`${API_BASE_URL}/api/bookings/${pendingPaymentBooking._id}/pay`, {}, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.data.success) {
        setSuccess("✅ ชำระเงินสำเร็จ! การจองได้รับการยืนยันแล้ว");
        setPendingPaymentBooking(null);
        setShowPaymentModal(false);
        fetchBookings(); // Refresh bookings to show updated status

        // Clear success message after 5 seconds
        setTimeout(() => setSuccess(""), 5000);
      }
    } catch (error) {
      console.error("Payment completion error:", error);
      setError("❌ ไม่สามารถดำเนินการชำระเงินได้ กรุณาลองใหม่อีกครั้ง");
      setTimeout(() => setError(""), 5000);
    }
  };

  // Handle payment click from reservation card
  const handleReservationPaymentClick = (booking) => {
    setPendingPaymentBooking(booking);
    setShowPaymentModal(true);
    setSuccess("💳 กรุณาเลือกวิธีการชำระเงิน");
  };

  // Handle cancellation click from reservation card
  const handleCancellationClick = (booking, refundInfo) => {
    setBookingToCancel(booking);
    setRefundInfoForCancellation(refundInfo);
    setShowCancellationModal(true);
  };

  // Handle successful cancellation
  const handleCancellationSuccess = () => {
    setShowCancellationModal(false);
    setBookingToCancel(null);
    setRefundInfoForCancellation(null);
    setSuccess("✅ Booking cancelled successfully!");
    fetchBookings();
  };

  // Handle vaccination preference checkbox
  const handleVaccinationPreference = (petId) => {
    setVaccinationPreferences((prev) => ({
      ...prev,
      [petId]: !prev[petId],
    }));
  };

  return (
    <div className="yourpets-container">
      {/* Header */}
      <SharedHeader />

      {/* Navigation */}
      <div className="hero-cat">
        <nav className="navigation">
          <Link to="/home" className="nav-item">
            หน้าหลัก 
          </Link>
          <Link to="/page/grooming-service" className="nav-item">
            อาบน้ำตัดขน
          </Link>
          <Link to="/page/pet-boarding" className="nav-item">
            รับฝากสัตว์เลี้ยง
          </Link>
          <Link to="/page/about-contact" className="nav-item">
            เกี่ยวกับเรา
          </Link>
          <Link to="/page/your-pets" className="nav-item active">
            สัตว์เลี้ยงของคุณ
          </Link>
        </nav>
      </div>

      {/* Alert Messages */}
      {error && (
        <div className="alert alert-error">
          <span className="alert-icon">⚠️</span>
          {error}
        </div>
      )}

      {warning && (
        <div className="alert alert-warning">
          <span className="alert-icon">⚠️</span>
          {warning}
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          <span className="alert-icon">✓</span>
          {success}
        </div>
      )}

      {/* Hero Section */}
      <div className="hero-section">
        <div className="hero-content"></div>
      </div>

      {/* About Section */}
      <div className="about-section">
        <h2 className="section-title">Homey Pets</h2>
        <h3 className="section-subtitle">สัตว์เลี้ยงของคุณ</h3>

        <div className="about-content">
          <p className="about-text">
            ที่ Homey Pets เรามิได้ใช้คิดแสน
            สัตว์เลี้ยงของท่านมีคุณภาพจากกราสำคัญหรือเป็น/ทู่ชื่อและภูมิใจสัตว์
            เราจำให้ท้าคุณช่วยดูแลหลักสุนัขต้นทูกและอุณูอีลบายขาจากช่วยเสาไปหริและนานหมดของการผู้ใช้ระหน่ามอากสุม
          </p>
          <p className="about-text">
            สัตว์เลี้ยงของใหญ่มีทำหุ้ดใต้การจ่ายอีด้วยอีผู้อ็ดอีคอื่ทำรีระน้ายบายเหมงท์
            มีร้อนกอบดูปลอมสิธุทชน้อย และหุ้มยอชางและร้านล็ลดู่ผมสามหรีอ
            ด้รแล้วคัดหู้บนัสไกูมีใช้คชบดูเดอใจ
            มีรูปวอลล์ภายในร้านตัวจริงอีกด้วย
          </p>
        </div>

        <h3 className="services-title">
          จัดการสัตว์เลี้ยงของคุณได้ง่ายและสะดวก
        </h3>

        {/* Services Grid */}
        <div className="services-grid">
          <div className="service-card">
            <div className="service-icon">📝</div>
            <p className="service-title">
              กรอกข้อมูล
              <br />
              สัตว์เลี้ยง
            </p>
          </div>
          <div className="service-card">
            <div className="service-icon">📊</div>
            <p className="service-title">
              ดูประวัติการดูแล
              <br />
              และวัคซีน
            </p>
          </div>
          <div className="service-card">
            <div className="service-icon">📅</div>
            <p className="service-title">
              จองการฝากเลี้ยง
              <br />
              ล่วงหน้า
            </p>
          </div>
          <div className="service-card">
            <div className="service-icon">🔔</div>
            <p className="service-title">
              รับการแจ้งเตือน
              <br />
              อัตโนมัติ
            </p>
          </div>
        </div>

                

        {/* Pets List */}
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: "60px",
          marginBottom: "30px"
        }}>
          <h2 className="section-title" style={{ margin: 0 }}>
            รายการสัตว์เลี้ยงของคุณ
          </h2>
          <button 
            className="add-another-pet-button" 
            onClick={openModal}
            style={{ marginBottom: 0 }}
          >
            <span className="plus-icon">➕</span>
            <span>เพิ่มสัตว์เลี้ยง</span>
          </button>
        </div>

        {archivedPets.length > 0 && (
          <div
            style={{
              marginTop: "20px",
              marginBottom: "30px",
              padding: "16px",
              borderRadius: "12px",
              background: "#f0f9ff",
              border: "1px solid #38bdf8",
              boxShadow: "0 6px 18px rgba(191, 219, 254, 0.6)",
              display: "flex",
              flexDirection: "column",
              gap: "6px"
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: "14px", fontWeight: 600, color: "#0369a1" }}>ℹ️</span>
                <span style={{ fontSize: "14px", fontWeight: 600, color: "#0369a1" }}>เช็คเอาต์แล้ว</span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                {archivedPets.length === 0 ? (
                  <span style={{ fontSize: 13, color: "#0369a1", fontWeight: 600 }}>สัตว์เลี้ยงของคุณ</span>
                ) : (
                  <>
                    {archivedPets.slice(0, 5).map((pet, idx) => (
                      <span
                        key={pet._id || pet.name || idx}
                        style={{
                          background: "#e0f2fe",
                          color: "#0369a1",
                          padding: "6px 10px",
                          borderRadius: 9999,
                          fontSize: 13,
                          fontWeight: 600,
                          border: "1px solid #bae6fd"
                        }}
                      >
                        {pet.name || "สัตว์เลี้ยง"}
                      </span>
                    ))}

                    {archivedPets.length > 5 && (
                      <span
                        style={{
                          background: "#f1f5f9",
                          color: "#334155",
                          padding: "6px 10px",
                          borderRadius: 9999,
                          fontSize: 13,
                          border: "1px solid #e2e8f0",
                          fontWeight: 600
                        }}
                      >
                        และอีก {archivedPets.length - 5} รายการ
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
            <span
              style={{
                fontSize: "13px",
                color: "#0f172a"
              }}
            >
              ดูประวัติได้ที่ <Link to="/page/pet-history" style={{ color: "#2563eb", fontWeight: "600", textDecoration: "underline" }}>หน้าประวัติการจอง</Link>
            </span>
            <span
              style={{
                fontSize: "12px",
                color: "#0f172a"
              }}
            >
              เพื่อความถูกต้องของข้อมูล กรุณาเพิ่มสัตว์เลี้ยงใหม่สำหรับการจองครั้งถัดไป
            </span>
          </div>
        )}

        {loading ? (
          <div className="loading-container">
            <div className="spinner-large"></div>
            <p>กำลังโหลดข้อมูล...</p>
          </div>
        ) : pets.length === 0 ? (
          <div className="pet-card-container">
            <div className="empty-state"> 
              <div className="empty-icon">🐾</div>
              <h3>คุณยังไม่มีสัตว์เลี้ยง</h3>
              <p>เริ่มต้นโดยการเพิ่มสัตว์เลี้ยงตัวแรกของคุณ</p>
              <button className="cta-button" onClick={openModal}>
                ➕ เพิ่มสัตว์เลี้ยงตัวแรก
              </button>
            </div>
          </div>
        ) : (
          <div className="pet-card-container">
            {pets.map((pet) => {
              const activeBooking = findPetBooking(pet._id);
              const petStatus = activeBooking?.petStatus;
              const statusMeta = petStatus?.currentStatus ? PET_STATUS_DETAILS[petStatus.currentStatus] : null;
              const statusColors = petStatus?.currentStatus ? PET_STATUS_COLORS[petStatus.currentStatus] : null;
              const isCheckedIn = activeBooking?.status === "checked-in";
              const deletionTime = scheduledDeletions[pet._id];
              const deletionTimestamp = deletionTime ? new Date(deletionTime).getTime() : null;
              const now = Date.now();
              const isDeletionScheduled = deletionTimestamp ? deletionTimestamp > now : false;
              const hasActiveBooking = Boolean(activeBooking);
              const vaccinationBlocked = needsVaccinationDocuments(pet) && !vaccinationPreferences[pet._id];
              const isBookingDisabled = vaccinationBlocked || hasActiveBooking;
              const bookingButtonStyle = {
                flex: 1,
                background: hasActiveBooking
                  ? "#9ca3af"
                  : vaccinationBlocked
                    ? "#ccc"
                    : "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                color: hasActiveBooking ? "#1f2937" : "white",
                cursor: isBookingDisabled ? "not-allowed" : "pointer",
                opacity: hasActiveBooking ? 0.85 : vaccinationBlocked ? 0.6 : 1,
                boxShadow: hasActiveBooking ? "none" : "0 3px 12px rgba(16, 185, 129, 0.3)",
                transition: "all 0.3s ease",
              };
              const bookingButtonTitle = hasActiveBooking ? "This pet already has an active booking request" : undefined;
              const bookingButtonText = hasActiveBooking ? "Already Booked" : "📅 จองการฝาก";
              return (
                <div
                  key={pet._id}
                  className={`pet-card${isDeletionScheduled ? " deletion-scheduled" : ""}`}
                  style={{
                    position: "relative",
                    ...(pet.status === "pending"
                      ? { borderLeft: "4px solid #f59e0b" }
                      : {})
                  }}
                >
                {isDeletionScheduled && (
                  <div
                    style={{
                      background: "#fef2f2",
                      border: "1px solid #fca5a5",
                      borderRadius: "14px",
                      padding: "14px",
                      marginBottom: "18px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px"
                    }}
                  >
                    <span
                      style={{
                        fontSize: "14px",
                        fontWeight: "700",
                        color: "#b91c1c"
                      }}
                    >
                      ⚠️ ข้อมูลสัตว์เลี้ยงจะถูกลบภายใน 10 นาที
                    </span>
                    <CountdownTimer targetDate={deletionTime} label="สัตว์เลี้ยงจะถูกลบในอีก" />
                  </div>
                )}
                {isCheckedIn && statusMeta && (
                  <div
                    style={{
                      position: "absolute",
                      top: "16px",
                      right: "16px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      background: statusColors?.background || "#f3f4f6",
                      color: statusColors?.color || "#1f2937",
                      borderRadius: "999px",
                      padding: "6px 12px",
                      border: `1px solid ${statusColors?.border || "#e5e7eb"}`,
                      fontSize: "12px",
                      fontWeight: "600",
                      boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)"
                    }}
                  >
                    <span style={{ fontSize: "18px" }}>{statusMeta.icon}</span>
                    <span>{statusMeta.label}</span>
                    <span style={{ fontSize: "11px" }}>{formatStatusTime(petStatus?.lastUpdated)}</span>
                  </div>
                )}
                <div className="pet-card-header">
                  <div
                    style={{
                      display: "flex",
                      gap: "10px",
                      alignItems: "center",
                      flex: 1,
                    }}
                  >
                    <span className="badge badge-available">
                      {pet.type === "dog" ? "🐕 สุนัข" : "🐈 แมว"}
                    </span>
                    {(() => {
                      const activeBooking = allBookings.find(
                        booking => booking.pet?._id === pet._id
                      );

                      const statusMessage = getBookingStatusMessage(activeBooking);

                      if (!statusMessage) {
                        return null;
                      }

                      const badgeStyles = {
                        background: "#9ca3af",
                        color: "#111827",
                        fontWeight: "bold",
                      };

                      if (activeBooking?.status === "pending" && activeBooking?.paymentStatus === "paid") {
                        badgeStyles.background = "#fbbf24";
                        badgeStyles.color = "#78350f";
                      }

                      if (activeBooking?.status === "confirmed") {
                        badgeStyles.background = "#86efac";
                        badgeStyles.color = "#166534";
                      }

                      if (activeBooking?.status === "rejected") {
                        badgeStyles.background = "#fca5a5";
                        badgeStyles.color = "#7f1d1d";
                      }

                      return (
                        <span
                          className="badge"
                          style={badgeStyles}
                        >
                          {statusMessage}
                        </span>
                      );
                    })()}
                    {pet.vaccineImages && pet.vaccineImages.length > 0 && (
                      <span className="badge badge-certified">
                        ✓ มีเอกสารวัคซีน ({pet.vaccineImages.length})
                      </span>
                    )}
                  </div>

                  {/* Zone Assignment - PROMINENT - Far Right */}
                  {pet.status === "approved" && pet.zone && (
                    <span
                      style={{
                        padding: "8px 16px",
                        background:
                          "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                        color: "white",
                        borderRadius: "20px",
                        fontSize: "14px",
                        fontWeight: "bold",
                        whiteSpace: "nowrap",
                        boxShadow: "0 2px 8px rgba(37, 99, 235, 0.3)",
                        marginRight: isCheckedIn && statusMeta ? "140px" : "0",
                        cursor: "pointer",
                        transition: "all 0.3s ease",
                      }}
                      onMouseEnter={(e) =>
                        (e.target.style.transform = "translateY(-2px)")
                      }
                      onMouseLeave={(e) =>
                        (e.target.style.transform = "translateY(0)")
                      }
                    >
                      🏠 {zonesLoading[pet.zone] ? (
                        <span style={{ fontSize: "12px" }}>
                          <i className="fas fa-spinner fa-spin"></i> กำลังโหลด...
                        </span>
                      ) : (
                        zones[pet.zone]?.zoneName || "ไม่พบข้อมูลโซน"
                      )}
                    </span>
                  )}
                </div>

                <div className="pet-card-body">
                  <div className="pet-image-section">
                    {pet.petImage ? (
                      <div className="pet-image">
                        <img src={pet.petImage} alt={pet.name} />
                      </div>
                    ) : (
                      <div
                        className="pet-image"
                        style={{
                          background:
                            "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "100px",
                        }}
                      >
                        {pet.type === "dog" ? "🐕" : "🐈"}
                      </div>
                    )}
                  </div>

                  <div className="pet-info-section">
                    <h2 className="pet-name">{pet.name}</h2>
                    <p className="pet-age">
                      อายุ {calculateAge(pet.birthYear)} ปี
                    </p>

                    {pet.species && (
                      <p className="pet-care-status">พันธุ์: {pet.species}</p>
                    )}

                    <div className="pet-owner-info">
                      <p className="owner-label">ข้อมูลเพิ่มเติม:</p>
                      <p className="owner-name">
                        <strong>เพศ:</strong>{" "}
                        {pet.gender === "male"
                          ? "ผู้"
                          : pet.gender === "female"
                          ? "เมีย"
                          : "ไม่ระบุ"}
                      </p>
                      <p className="owner-name">
                        <strong>น้ำหนัก:</strong> {pet.weight} กก.
                      </p>
                      {pet.color && (
                        <p className="owner-name">
                          <strong>สี:</strong> {pet.color}
                        </p>
                      )}
                      {pet.allergies && pet.allergies.length > 0 && (
                        <p className="owner-name">
                          <strong>อาหารที่แพ้:</strong>{" "}
                          {pet.allergies.join(", ")}
                        </p>
                      )}
                      {pet.healthNotes && (
                        <p className="owner-name">
                          <strong>หมายเหตุ:</strong> {pet.healthNotes}
                        </p>
                      )}
                    </div>
                    {/* 💉 Vaccine Status Summary - CLEAN */}
                    {pet.vaccineStatusInfo && (
                      <div
                        style={{
                          marginTop: "15px",
                          padding: "12px",
                          background: "linear-gradient(135deg, #e0e7ff 0%, #f3e8ff 100%)",
                          border: "1px solid #c7d2fe",
                          borderRadius: "8px",
                          borderLeft: "4px solid #7c3aed",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                          <p style={{ fontWeight: "bold", color: "#5b21b6", margin: 0, fontSize: "14px" }}>
                            💉 สถานะวัคซีน
                          </p>
                        </div>

                        {/* Status Counts */}
                        <div style={{ display: "flex", gap: "8px", marginBottom: "8px", flexWrap: "wrap" }}>
                          <span
                            style={{
                              padding: "4px 10px",
                              background: "#d1fae5",
                              color: "#065f46",
                              borderRadius: "12px",
                              fontSize: "12px",
                              fontWeight: "bold",
                            }}
                          >
                            ✅ Completed: {(() => {
                              const completed = Object.values(pet.vaccineStatusInfo || {}).filter(v => v.status === 'completed').length;
                              return `${completed}/7`;
                            })()}
                          </span>
                          <span
                            style={{
                              padding: "4px 10px",
                              background: "#fef3c7",
                              color: "#78350f",
                              borderRadius: "12px",
                              fontSize: "12px",
                              fontWeight: "bold",
                            }}
                          >
                            ⏳ Pending: {(() => {
                              const pending = Object.values(pet.vaccineStatusInfo || {}).filter(v => v.status === 'pending').length;
                              return `${pending}/7`;
                            })()}
                          </span>
                        </div>

                        {/* Last Updated Date */}
                        {pet.adminVaccineInfo?.filledAt && (
                          <p
                            style={{
                              color: "#5b21b6",
                              fontSize: "12px",
                              margin: 0,
                            }}
                          >
                            <strong>อัพเดท:</strong> {new Date(pet.adminVaccineInfo.filledAt).toLocaleDateString('th-TH')}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Rejection Reason */}
                    {pet.status === "rejected" && pet.rejectionReason && (
                      <div
                        style={{
                          marginTop: "15px",
                          padding: "12px",
                          background: "#fee",
                          border: "1px solid #fca5a5",
                          borderRadius: "8px",
                          borderLeft: "4px solid #dc2626",
                        }}
                      >
                        <p
                          style={{
                            marginBottom: "8px",
                            fontWeight: "bold",
                            color: "#7f1d1d",
                          }}
                        >
                          📋 เหตุผลในการปฏิเสธ:
                        </p>
                        <p
                          style={{
                            color: "#7f1d1d",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                          }}
                        >
                          {pet.rejectionReason}
                        </p>
                      </div>
                    )}

                    {/* Vaccination Warning & Checkbox - REQUIRED */}
                    {(pet.status === "approved" || pet.status === "approved_with_vaccine_required") && needsVaccinationDocuments(pet) && (
                      <div
                        style={{
                          marginTop: "15px",
                          padding: "14px",
                          background: "#fef3c7",
                          border: "2px solid #f59e0b",
                          borderRadius: "8px",
                          borderLeft: "6px solid #f59e0b",
                          boxShadow: "0 4px 12px rgba(245, 158, 11, 0.15)",
                        }}
                      >
                        <p
                          style={{
                            marginBottom: "8px",
                            fontWeight: "bold",
                            color: "#92400e",
                            fontSize: "15px",
                          }}
                        >
                          ⚠️ ไม่มีเอกสารวัคซีน - ✓ จำเป็นต้องยืนยัน
                        </p>
                        <p
                          style={{
                            color: "#92400e",
                            fontSize: "13px",
                            marginBottom: "12px",
                            lineHeight: "1.5",
                          }}
                        >
                          สัตว์เลี้ยงของคุณยังไม่มีเอกสารวัคซีน 
                          โปรดทำเครื่องหมายช่องด้านล่างเพื่อยืนยันว่าคุณต้องการฉีดวัคซีนที่ร้าน
                          <strong style={{ display: "block", marginTop: "4px" }}>จำเป็นต้องทำเครื่องหมายก่อนจองการฝาก</strong>
                        </p>
                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            cursor: "pointer",
                            userSelect: "none",
                            padding: "10px",
                            background: "rgba(255, 255, 255, 0.5)",
                            borderRadius: "6px",
                            border: vaccinationPreferences[pet._id] ? "2px solid #22c55e" : "2px solid #fbbf24",
                            transition: "all 0.3s ease",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={vaccinationPreferences[pet._id] || false}
                            onChange={() =>
                              handleVaccinationPreference(pet._id)
                            }
                            style={{
                              width: "20px",
                              height: "20px",
                              cursor: "pointer",
                              accentColor: "#f59e0b",
                            }}
                          />
                          <span
                            style={{
                              color: "#92400e",
                              fontWeight: "600",
                              fontSize: "14px",
                            }}
                          >
                            ✓ ยืนยันว่าต้องการฉีดวัคซีนที่ร้านก่อนการฝาก
                          </span>
                        </label>
                        {vaccinationPreferences[pet._id] && (
                          <p
                            style={{
                              marginTop: "10px",
                              color: "#22c55e",
                              fontWeight: "bold",
                              fontSize: "13px",
                            }}
                          >
                            ✅ ยืนยันแล้ว - สามารถจองการฝากได้
                          </p>
                        )}
                      </div>
                    )}
                    {isCheckedIn && statusMeta && (
                      <div
                        style={{
                          marginTop: "16px",
                          padding: "14px",
                          background: statusColors?.background || "#f3f4f6",
                          borderRadius: "12px",
                          border: `1px solid ${statusColors?.border || "#d1d5db"}`,
                          display: "flex",
                          flexDirection: "column",
                          gap: "6px"
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "12px"
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              fontWeight: "600",
                              color: statusColors?.color || "#1f2937",
                              fontSize: "13px"
                            }}
                          >
                            <span style={{ fontSize: "18px" }}>{statusMeta.icon}</span>
                            <span>{statusMeta.label}</span>
                          </div>
                          <div
                            style={{
                              textAlign: "right",
                              fontSize: "11px",
                              color: "#4b5563"
                            }}
                          >
                            <div>🕒 {formatStatusTime(petStatus?.lastUpdated)}</div>
                            <div>{getRelativeStatusTime(petStatus?.lastUpdated)}</div>
                          </div>
                        </div>
                        <p
                          style={{
                            margin: 0,
                            fontSize: "12px",
                            color: "#334155",
                            lineHeight: "1.5"
                          }}
                        >
                          {statusMeta.message}
                        </p>
                      </div>
                    )}

                    {/* ✨ Active Booking Summary Card - COLLAPSIBLE */}
                    {findPetBooking(pet._id) && (
                      <div
                        style={{
                          marginTop: "15px",
                          background: "linear-gradient(135deg, #667eea15 0%, #764ba215 100%)",
                          border: "2px solid #667eea",
                          borderRadius: "12px",
                          borderLeft: "6px solid #667eea",
                          boxShadow: "0 4px 12px rgba(102, 126, 234, 0.15)",
                          overflow: "hidden",
                        }}
                      >
                        {/* Collapsible Header */}
                        <div
                          onClick={() => toggleBookingSummary(pet._id)}
                          style={{
                            padding: "14px 16px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            cursor: "pointer",
                            background: expandedBookingSummary[pet._id] 
                              ? "linear-gradient(135deg, #667eea25 0%, #764ba225 100%)"
                              : "transparent",
                            borderBottom: expandedBookingSummary[pet._id] ? "1px solid #667eea40" : "none",
                            transition: "all 0.2s ease",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
                            {/* Pet Info */}
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <span style={{ fontSize: "18px" }}>
                                {findPetBooking(pet._id)?.pet?.type === "dog" ? "🐕" : "🐱"}
                              </span>
                              <div>
                                <p style={{ margin: 0, fontWeight: "bold", fontSize: "13px", color: "#1a1a1a" }}>
                                  {findPetBooking(pet._id)?.pet?.name || "Pet"}
                                </p>
                              </div>
                            </div>

                            {/* Date Range */}
                            <div style={{ 
                              display: "flex", 
                              alignItems: "center", 
                              gap: "8px",
                              fontSize: "11px",
                              color: "#666",
                              flex: 1
                            }}>
                              <span>
                                {new Date(findPetBooking(pet._id)?.checkInDate).toLocaleDateString("th-TH", { month: "short", day: "numeric" })}
                                {" • "}
                                {findPetBooking(pet._id)?.checkInTime || new Date(findPetBooking(pet._id)?.checkInDate).toLocaleTimeString("th-TH", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                              <span style={{ color: "#999" }}>→</span>
                              <span>
                                {new Date(findPetBooking(pet._id)?.checkOutDate).toLocaleDateString("th-TH", { month: "short", day: "numeric" })}
                                {" • "}
                                {findPetBooking(pet._id)?.checkOutTime || new Date(findPetBooking(pet._id)?.checkOutDate).toLocaleTimeString("th-TH", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </div>

                            {/* Duration Badge */}
                            <span style={{
                              padding: "4px 10px",
                              background: "#e0f2fe",
                              color: "#0369a1",
                              borderRadius: "12px",
                              fontSize: "11px",
                              fontWeight: "bold",
                              whiteSpace: "nowrap",
                            }}>
                              📅 {Math.ceil((new Date(findPetBooking(pet._id)?.checkOutDate) - new Date(findPetBooking(pet._id)?.checkInDate)) / (1000 * 60 * 60 * 24))} วัน
                            </span>

                            {/* Zone Badge */}
                            {findPetBooking(pet._id)?.zone?.zoneName && (
                              <span style={{
                                padding: "4px 10px",
                                background: "#f0fdf4",
                                color: "#15803d",
                                borderRadius: "12px",
                                fontSize: "11px",
                                fontWeight: "bold",
                                whiteSpace: "nowrap",
                                border: "1px solid #86efac",
                              }}>
                                🏨 {findPetBooking(pet._id)?.zone?.zoneName}
                              </span>
                            )}

                            {/* Status Badge */}
                            <span
                              style={{
                                padding: "4px 10px",
                                background:
                                  findPetBooking(pet._id)?.status === "checked-in"
                                    ? "#f59e0b"
                                    : "#6366f1",
                                color: "white",
                                borderRadius: "12px",
                                fontSize: "11px",
                                fontWeight: "bold",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {findPetBooking(pet._id)?.status === "checked-in"
                                ? "⏳ เข้าพักแล้ว"
                                : "✓ ยืนยันแล้ว"}
                            </span>
                          </div>

                          {/* Chevron Toggle */}
                          <button
                            style={{
                              background: "none",
                              border: "none",
                              fontSize: "18px",
                              cursor: "pointer",
                              padding: "4px 8px",
                              transition: "transform 0.3s ease",
                              transform: expandedBookingSummary[pet._id] ? "rotate(180deg)" : "rotate(0deg)",
                              color: expandedBookingSummary[pet._id] ? "#667eea" : "#999",
                            }}
                          >
                            ▼
                          </button>
                        </div>

                        {/* Expandable Content */}
                        {expandedBookingSummary[pet._id] && (
                          <div style={{
                            padding: "16px",
                            animation: "slideDown 0.3s ease forwards",
                          }}>
                            {/* Countdown Section - LIVE UPDATING */}
                            <div
                              style={{
                                background: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
                                padding: "12px",
                                borderRadius: "8px",
                                marginBottom: "12px",
                              }}
                            >
                              <CountdownTimer
                                checkInDate={findPetBooking(pet._id)?.scheduledCheckIn || findPetBooking(pet._id)?.checkInDate}
                                checkOutDate={findPetBooking(pet._id)?.scheduledCheckOut || findPetBooking(pet._id)?.checkOutDate}
                                compact={false}
                              />
                            </div>

                            {/* Booking Details Grid */}
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "1fr 1fr",
                                gap: "10px",
                                marginBottom: "12px",
                              }}
                            >
                              <div
                                style={{
                                  background: "white",
                                  padding: "10px",
                                  borderRadius: "8px",
                                  borderLeft: "3px solid #667eea",
                                }}
                              >
                                <p
                                  style={{
                                    fontSize: "11px",
                                    color: "#666",
                                    margin: "0 0 4px 0",
                                    fontWeight: "600",
                                  }}
                                >
                                  📍 เข้ารับการฝาก
                                </p>
                                <p
                                  style={{
                                    fontSize: "12px",
                                    color: "#1a1a1a",
                                    margin: 0,
                                    fontWeight: "bold",
                                  }}
                                >
                                  {new Date(
                                    findPetBooking(pet._id)?.checkInDate
                                  ).toLocaleDateString("th-TH", {
                                    month: "short",
                                    day: "numeric",
                                  })}
                                </p>
                                <p
                                  style={{
                                    fontSize: "10px",
                                    color: "#888",
                                    margin: "2px 0 0 0",
                                  }}
                                >
                                  {findPetBooking(pet._id)?.checkInTime || new Date(
                                    findPetBooking(pet._id)?.checkInDate
                                  ).toLocaleTimeString("th-TH", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                              </div>

                              <div
                                style={{
                                  background: "white",
                                  padding: "10px",
                                  borderRadius: "8px",
                                  borderLeft: "3px solid #667eea",
                                }}
                              >
                                <p
                                  style={{
                                    fontSize: "11px",
                                    color: "#666",
                                    margin: "0 0 4px 0",
                                    fontWeight: "600",
                                  }}
                                >
                                  📍 วันออกการฝาก
                                </p>
                                <p
                                  style={{
                                    fontSize: "12px",
                                    color: "#1a1a1a",
                                    margin: 0,
                                    fontWeight: "bold",
                                  }}
                                >
                                  {new Date(
                                    findPetBooking(pet._id)?.checkOutDate
                                  ).toLocaleDateString("th-TH", {
                                    month: "short",
                                    day: "numeric",
                                  })}
                                </p>
                                <p
                                  style={{
                                    fontSize: "10px",
                                    color: "#888",
                                    margin: "2px 0 0 0",
                                  }}
                                >
                                  {findPetBooking(pet._id)?.checkOutTime || new Date(
                                    findPetBooking(pet._id)?.checkOutDate
                                  ).toLocaleTimeString("th-TH", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                              </div>
                            </div>

                            {findPetBooking(pet._id)?.actualCheckInTime && (
                              <div
                                style={{
                                  marginBottom: "12px",
                                  background: "#f0fdf4",
                                  borderRadius: "8px",
                                  borderLeft: "4px solid #22c55e",
                                  padding: "10px",
                                }}
                              >
                                <p
                                  style={{
                                    fontSize: "11px",
                                    color: "#166534",
                                    fontWeight: "600",
                                    margin: "0 0 6px 0",
                                  }}
                                >
                                  ✅ เวลาเข้าจริง
                                </p>
                                <p
                                  style={{
                                    fontSize: "12px",
                                    color: "#14532d",
                                    margin: 0,
                                  }}
                                >
                                  {new Date(findPetBooking(pet._id)?.actualCheckInTime).toLocaleString("th-TH", {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  })}
                                </p>
                              </div>
                            )}

                            {findPetBooking(pet._id)?.timeViolation?.lateCheckIn?.fee > 0 && (
                              <div
                                style={{
                                  marginBottom: "12px",
                                  padding: "10px",
                                  background: "#fee",
                                  borderRadius: "8px",
                                  borderLeft: "4px solid #dc2626",
                                  color: "#7f1d1d",
                                  fontSize: "12px",
                                  fontWeight: "600",
                                }}
                              >
                                ⚠️ ช้ากว่ากำหนด {findPetBooking(pet._id)?.timeViolation?.lateCheckIn?.minutes} นาที (ค่าปรับ ฿{findPetBooking(pet._id)?.timeViolation?.lateCheckIn?.fee})
                              </div>
                            )}

                            {findPetBooking(pet._id)?.actualCheckOutTime && (
                              <div
                                style={{
                                  marginBottom: "12px",
                                  background: "#f0f9ff",
                                  borderRadius: "8px",
                                  borderLeft: "4px solid #0284c7",
                                  padding: "10px",
                                }}
                              >
                                <p
                                  style={{
                                    fontSize: "11px",
                                    color: "#0c4a6e",
                                    fontWeight: "600",
                                    margin: "0 0 6px 0",
                                  }}
                                >
                                  ✅ เวลาออกจริง
                                </p>
                                <p
                                  style={{
                                    fontSize: "12px",
                                    color: "#0f172a",
                                    margin: 0,
                                  }}
                                >
                                  {new Date(findPetBooking(pet._id)?.actualCheckOutTime).toLocaleString("th-TH", {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  })}
                                </p>
                              </div>
                            )}

                            {findPetBooking(pet._id)?.timeViolation?.lateCheckOut?.fee > 0 && (
                              <div
                                style={{
                                  marginBottom: "12px",
                                  padding: "10px",
                                  background: "#fee",
                                  borderRadius: "8px",
                                  borderLeft: "4px solid #dc2626",
                                  color: "#7f1d1d",
                                  fontSize: "12px",
                                  fontWeight: "600",
                                }}
                              >
                                ⚠️ ออกช้ากว่ากำหนด {findPetBooking(pet._id)?.timeViolation?.lateCheckOut?.minutes} นาที (ค่าปรับ ฿{findPetBooking(pet._id)?.timeViolation?.lateCheckOut?.fee})
                              </div>
                            )}

                            {findPetBooking(pet._id)?.timeViolation?.earlyCheckOut?.minutes > 0 && (
                              <div
                                style={{
                                  marginBottom: "12px",
                                  padding: "10px",
                                  background: "#fefce8",
                                  borderRadius: "8px",
                                  borderLeft: "4px solid #ca8a04",
                                  color: "#78350f",
                                  fontSize: "12px",
                                  fontWeight: "600",
                                }}
                              >
                                ⚠️ ออกเร็วกว่ากำหนด {findPetBooking(pet._id)?.timeViolation?.earlyCheckOut?.minutes} นาที
                              </div>
                            )}

                            {/* Zone Section */}
                            {findPetBooking(pet._id)?.zone && (
                              <div
                                style={{
                                  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                                  color: "white",
                                  padding: "10px",
                                  borderRadius: "8px",
                                  textAlign: "center",
                                  fontSize: "12px",
                                  fontWeight: "bold",
                                  marginBottom: "12px",
                                }}
                              >
                                🏠 {findPetBooking(pet._id)?.zone?.zoneName || findPetBooking(pet._id)?.zone}
                              </div>
                            )}

                            {/* Services & Price */}
                            {((findPetBooking(pet._id)?.services?.length > 0 ||
                              findPetBooking(pet._id)?.additionalServices?.length > 0 ||
                              findPetBooking(pet._id)?.additionalVaccines?.length > 0) ||
                              findPetBooking(pet._id)?.totalPrice) && (
                              <div>
                                {(() => {
                                  const booking = findPetBooking(pet._id);
                                  console.log(`Booking data for pet ${pet._id}:`, {
                                    services: booking?.services,
                                    additionalServices: booking?.additionalServices,
                                    additionalVaccines: booking?.additionalVaccines,
                                    allFields: Object.keys(booking || {})
                                  });
                                  return null;
                                })()}
                                {(findPetBooking(pet._id)?.services ||
                                  findPetBooking(pet._id)?.additionalServices ||
                                  findPetBooking(pet._id)?.additionalVaccines) &&
                                  ((findPetBooking(pet._id)?.services?.length > 0) ||
                                    (findPetBooking(pet._id)?.additionalServices?.length > 0) ||
                                    (findPetBooking(pet._id)?.additionalVaccines?.length > 0)) && (
                                    <div
                                      style={{
                                        background: "white",
                                        padding: "10px",
                                        borderRadius: "8px",
                                        marginBottom: "10px",
                                      }}
                                    >
                                      <p
                                        style={{
                                          fontSize: "12px",
                                          color: "#666",
                                          margin: "0 0 8px 0",
                                          fontWeight: "600",
                                        }}
                                      >
                                        🛁 บริการ:
                                      </p>
                                      <div
                                        style={{
                                          display: "flex",
                                          gap: "6px",
                                          flexWrap: "wrap",
                                        }}
                                      >
                                        {findPetBooking(pet._id)?.services?.map(
                                          (service, idx) => (
                                            <span
                                              key={`service-${idx}`}
                                              style={{
                                                background: "#f0f9ff",
                                                color: "#0369a1",
                                                padding: "4px 10px",
                                                borderRadius: "16px",
                                                fontSize: "11px",
                                                fontWeight: "600",
                                                border: "1px solid #0369a1",
                                              }}
                                            >
                                              {service.name || service}
                                            </span>
                                          )
                                        )}
                                        {findPetBooking(pet._id)?.additionalServices?.length > 0 && findPetBooking(pet._id)?.additionalServices?.map(
                                          (service, idx) => (
                                            <span
                                              key={`addon-${idx}`}
                                              style={{
                                                background: "#fef3c7",
                                                color: "#92400e",
                                                padding: "4px 10px",
                                                borderRadius: "16px",
                                                fontSize: "11px",
                                                fontWeight: "600",
                                                border: "1px solid #fbbf24",
                                              }}
                                            >
                                              {service.service?.name || service.name || service}
                                            </span>
                                          )
                                        )}
                                        {findPetBooking(pet._id)?.additionalVaccines?.map(
                                          (vaccine, idx) => (
                                            <span
                                              key={`vaccine-${idx}`}
                                              style={{
                                                background: "#dbeafe",
                                                color: "#1d4ed8",
                                                padding: "4px 10px",
                                                borderRadius: "16px",
                                                fontSize: "11px",
                                                fontWeight: "600",
                                                border: "1px solid #93c5fd",
                                              }}
                                            >
                                              {vaccine.name}
                                            </span>
                                          )
                                        )}
                                      </div>
                                    </div>
                                  )}

                                {/* {findPetBooking(pet._id)?.totalPrice && (
                                  <div
                                    style={{
                                      background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                                      padding: "12px",
                                      borderRadius: "8px",
                                      textAlign: "center",
                                      border: "1px solid #6ee7b7",
                                    }}
                                  >
                                    <p
                                      style={{
                                        fontSize: "13px",
                                        color: "white",
                                        fontWeight: "bold",
                                        margin: 0,
                                      }}
                                    >
                                      💰 รวมทั้งสิ้น ฿{findPetBooking(pet._id)?.totalPrice?.toLocaleString("th-TH")}
                                    </p>
                                  </div>
                                )} */}

                                {/* 💳 Payment Button - Show when payment is pending */}
                                {/* {findPetBooking(pet._id)?.paymentStatus === "pending" && (
                                  <button
                                    onClick={() => handleReservationPaymentClick(findPetBooking(pet._id))}
                                    style={{
                                      width: "100%",
                                      marginTop: "12px",
                                      padding: "14px",
                                      background: "linear-gradient(135deg, #f59e0b 0%, #dc2626 100%)",
                                      color: "white",
                                      border: "none",
                                      borderRadius: "8px",
                                      fontSize: "15px",
                                      fontWeight: "bold",
                                      cursor: "pointer",
                                      transition: "all 0.3s ease",
                                      boxShadow: "0 4px 12px rgba(245, 158, 11, 0.3)",
                                    }}
                                    onMouseEnter={(e) => {
                                      e.target.style.transform = "translateY(-2px)";
                                      e.target.style.boxShadow = "0 6px 16px rgba(245, 158, 11, 0.4)";
                                    }}
                                    onMouseLeave={(e) => {
                                      e.target.style.transform = "translateY(0)";
                                      e.target.style.boxShadow = "0 4px 12px rgba(245, 158, 11, 0.3)";
                                    }}
                                  >
                                    💳 ชำระเงินเดี๋ยวนี้
                                  </button>
                                )} */}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Booking Status Badge - Keep for backward compatibility */}
                    {pet.currentBooking && !findPetBooking(pet._id) && (
                      <div
                        style={{
                          marginTop: "15px",
                          padding: "12px",
                          background: "#dbeafe",
                          border: "1px solid #93c5fd",
                          borderRadius: "8px",
                          borderLeft: "4px solid #3b82f6",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            marginBottom: "8px",
                          }}
                        >
                          <p
                            style={{
                              fontWeight: "bold",
                              color: "#1e40af",
                              margin: 0,
                              fontSize: "14px",
                            }}
                          >
                            📅 การจองปัจจุบัน
                          </p>
                          <span
                            style={{
                              padding: "4px 10px",
                              background:
                                pet.currentBooking.status === "confirmed"
                                  ? "#22c55e"
                                  : pet.currentBooking.status === "pending" && pet.currentBooking.paymentStatus === "paid"
                                  ? "#f97316"
                                  : pet.currentBooking.status === "pending"
                                  ? "#9ca3af"
                                  : "#3b82f6",
                              color: "white",
                              borderRadius: "12px",
                              fontSize: "11px",
                              fontWeight: "bold",
                            }}
                          >
                            {pet.currentBooking.status === "confirmed" && pet.currentBooking.paymentStatus === "paid"
                              ? "✅ ได้รับการอนุมัติ"
                              : pet.currentBooking.status === "pending" && pet.currentBooking.paymentStatus === "paid"
                              ? "💳 จ่ายแล้ว"
                              : pet.currentBooking.status === "pending"
                              ? "🔵 รอดำเนินการ"
                              : pet.currentBooking.status === "checked_in"
                              ? "✓ อยู่ในการฝาก"
                              : pet.currentBooking.status}
                          </span>
                        </div>
                        <p
                          style={{
                            color: "#1e40af",
                            fontSize: "13px",
                            margin: "4px 0",
                          }}
                        >
                          <strong>วันที่:</strong>{" "}
                          {new Date(
                            pet.currentBooking.checkInDate
                          ).toLocaleDateString("th-TH")}{" "}
                          -{" "}
                          {new Date(
                            pet.currentBooking.checkOutDate
                          ).toLocaleDateString("th-TH")}
                        </p>
                        {pet.currentBooking.zone && (
                          <p
                            style={{
                              color: "#1e40af",
                              fontSize: "13px",
                              margin: "4px 0",
                            }}
                          >
                            <strong>โซน:</strong> {pet.currentBooking.zone}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Vaccine & Booking Information - Collapsible Dropdown */}
                    {(pet.status === "approved" || pet.status === "approved_with_vaccine_required") &&
                      (pet.boardingEndDate ||
                        pet.zone ||
                        pet.adminVaccineInfo ||
                        pet.vaccineStatusInfo) && (
                        <div className="booking-info-section">
                          <button
                            className="booking-info-button"
                            onClick={() => toggleBooking(pet._id)}
                          >
                            <span>📋 ข้อมูลการฝาก & วัคซีน</span>
                            <span className="booking-toggle-icon">
                              {expandedBooking[pet._id] ? "▲" : "▼"}
                            </span>
                          </button>

                          {expandedBooking[pet._id] && (
                            <div className="booking-details">
                              {/* Countdown */}
                              {pet.boardingEndDate && (
                                <div className="booking-detail-item">
                                  <p className="booking-detail-title">
                                    ⏱️ การนับถอยหลัง:
                                  </p>
                                  <CountdownDisplay
                                    endDate={pet.boardingEndDate}
                                  />
                                </div>
                              )}

                              {/* Boarding Dates */}
                              {pet.boardingStartDate && pet.boardingEndDate && (
                                <div className="booking-detail-item">
                                  <p className="booking-detail-title">
                                    📅 วันการฝาก:
                                  </p>
                                  <p className="booking-detail-content">
                                    {new Date(
                                      pet.boardingStartDate
                                    ).toLocaleDateString("th-TH")}{" "}
                                    -{" "}
                                    {new Date(
                                      pet.boardingEndDate
                                    ).toLocaleDateString("th-TH")}
                                    <br />
                                    <span className="booking-days">
                                      ({pet.boardingDays || 0} วัน)
                                    </span>
                                  </p>
                                </div>
                              )}

                              {/* Admin Vaccination Info */}
                              {pet.adminVaccineInfo && (
                                <div className="booking-detail-item">
                                  <p className="booking-detail-title">
                                    💉 ข้อมูลวัคซีน (ตรวจโดยผู้ดูแล):
                                  </p>
                                  <div className="vaccine-info-section">
                                    <p className="vaccine-info-row">
                                      <strong>สถานะ:</strong>
                                      <span
                                        className={`vaccine-status-badge vaccine-status-${pet.adminVaccineInfo.status}`}
                                      >
                                        {pet.adminVaccineInfo.status === "OK"
                                          ? "✓ ได้รับการยืนยัน"
                                          : pet.adminVaccineInfo.status ===
                                            "pending"
                                          ? "⏳ รอการฉีด"
                                          : "⚠ หมดอายุ"}
                                      </span>
                                    </p>
                                    <p className="vaccine-info-row">
                                      <strong>วันที่:</strong>{" "}
                                      {pet.adminVaccineInfo.date || "ไม่ระบุ"}
                                    </p>
                                  </div>

                                  {/* Vaccine Types */}
                                  {pet.adminVaccineInfo.types && (
                                    <div className="vaccine-types-container">
                                      <p className="vaccine-types-title">
                                        วัคซีนที่ทำการฉีด:
                                      </p>
                                      <div className="vaccine-types-grid">
                                        {Object.entries(
                                          pet.adminVaccineInfo.types
                                        ).map(([vaccineCode, isChecked]) => {
                                          const isConfirmed =
                                            pet.adminVaccineInfo
                                              .confirmedVaccines &&
                                            pet.adminVaccineInfo
                                              .confirmedVaccines[vaccineCode];
                                          return (
                                            <div
                                              key={vaccineCode}
                                              className={`vaccine-type-badge ${
                                                isConfirmed ? "confirmed" : ""
                                              }`}
                                            >
                                              <span>
                                                {isConfirmed ? "✓" : "○"}{" "}
                                                {vaccineCode}
                                              </span>
                                              {isConfirmed && (
                                                <span className="vaccine-confirmed-label">
                                                  Confirmed
                                                </span>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                    <div className="pet-action-buttons">
                      {pet.status === "rejected" ? (
                        <>
                          <button
                            className="view-more-button"
                            style={{
                              flex: 1,
                              background:
                                "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                            }}
                            onClick={() => openEditModal(pet)}
                          >
                            ✏️ แก้ไขข้อมูล
                          </button>
                          <button
                            className="view-more-button"
                            style={{
                              flex: 1,
                              background:
                                "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                            }}
                            onClick={() => handleResubmitPet(pet._id, pet.name)}
                            disabled={isResubmitting}
                          >
                            {isResubmitting ? "⏳ กำลังส่ง..." : "🔄 ส่งใหม่"}
                          </button>
                        </>
                      ) : pet.status === "approved" ||
                        pet.status === "approved_with_vaccine_required" ? (
                        <>
                          <button
                            className="view-more-button"
                            style={bookingButtonStyle}
                            onClick={() => {
                              if (!isBookingDisabled) {
                                openBookingModal(pet);
                              }
                            }}
                            disabled={isBookingDisabled}
                            title={bookingButtonTitle}
                          >
                            {bookingButtonText}
                          </button>
                          {/* Edit button disabled for approved pets */}
                          {/* <button
                            className="view-more-button"
                            style={{
                              flex: 1,
                              background:
                                "linear-gradient(135deg, #ffa500 0%, #ff8c00 100%)",
                            }}
                            onClick={() => openEditModal(pet)}
                          >
                            ✏️ แก้ไข
                          </button> */}
                          {/* <button
                            className="view-more-button"
                            style={{
                              flex: 1,
                              background:
                                "linear-gradient(135deg, #ff6b6b 0%, #ff5252 100%)",
                            }}
                            onClick={() => handleDeletePet(pet._id, pet.name)}
                          >
                            🗑️ ลบ
                          </button> */}
                        </>
                      ) : (
                        <>
                          <button
                            className="view-more-button"
                            style={{
                              flex: 1,
                              background:
                                "linear-gradient(135deg, #ffa500 0%, #ff8c00 100%)",
                            }}
                            onClick={() => openEditModal(pet)}
                          >
                            ✏️ แก้ไข
                          </button>
                          <button
                            className="view-more-button"
                            style={{
                              flex: 1,
                              background:
                                "linear-gradient(135deg, #ff6b6b 0%, #ff5252 100%)",
                            }}
                            onClick={() => handleDeletePet(pet._id, pet.name)}
                          >
                            🗑️ ลบ
                          </button>
                        </>
                      )}
                    </div>

                    {/* 💳 Payment Button - Show for pending bookings with payment due */}
                    {(() => {
                      const pendingBooking = findPendingBooking(pet._id);
                      if (!pendingBooking) {
                        return null;
                      }
                      const pendingAmount = getRefundBaseAmount(pendingBooking);
                      return (
                        <div style={{
                          marginTop: "12px",
                          display: "flex",
                          gap: "8px"
                        }}>
                          <button
                            onClick={() => handleReservationPaymentClick(pendingBooking)}
                            style={{
                              flex: 1,
                              padding: "12px 16px",
                              background: "linear-gradient(135deg, #f59e0b 0%, #dc2626 100%)",
                              color: "white",
                              border: "none",
                              borderRadius: "8px",
                              fontSize: "14px",
                              fontWeight: "bold",
                              cursor: "pointer",
                              transition: "all 0.3s ease",
                              boxShadow: "0 4px 12px rgba(245, 158, 11, 0.3)"
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.transform = "translateY(-2px)";
                              e.target.style.boxShadow = "0 6px 16px rgba(245, 158, 11, 0.4)";
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.transform = "translateY(0)";
                              e.target.style.boxShadow = "0 4px 12px rgba(245, 158, 11, 0.3)";
                            }}
                          >
                            💳 ชำระเงินเดี๋ยวนี้ ฿{pendingAmount.toLocaleString("th-TH")}
                          </button>
                        </div>
                      );
                    })()}

                    {/* 💎 Additional Charges Payment Button */}
                    {(() => {
                      const activeBooking = findPetBooking(pet._id);
                      if (!activeBooking || !activeBooking.additionalCharges) {
                        return null;
                      }
                      const pendingCharges = activeBooking.additionalCharges.filter(c => c.status === 'pending');
                      if (pendingCharges.length === 0) {
                        return null;
                      }
                      const totalAmount = pendingCharges.reduce((sum, c) => sum + (c.amount || 0), 0);
                      return (
                        <div style={{
                          marginTop: "12px",
                          padding: "12px",
                          background: "#fef3c7",
                          border: "2px solid #f59e0b",
                          borderRadius: "8px"
                        }}>
                          <div style={{ marginBottom: "8px" }}>
                            <p style={{ margin: "0 0 4px 0", fontSize: "13px", fontWeight: "600", color: "#92400e" }}>
                              💎 ค่าบริการเพิ่มเติม (ค้างชำระ)
                            </p>
                            {pendingCharges.map((charge, idx) => (
                              <div key={idx} style={{ fontSize: "12px", color: "#78350f", marginBottom: "2px" }}>
                                • {charge.reason}: ฿{charge.amount?.toLocaleString("th-TH") || "0"}
                              </div>
                            ))}
                            <p style={{ margin: "6px 0 0 0", fontSize: "14px", fontWeight: "700", color: "#92400e" }}>
                              รวม: ฿{totalAmount.toLocaleString("th-TH")}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              if (window.confirm(`ต้องการชำระค่าบริการเพิ่มเติม ฿${totalAmount.toLocaleString("th-TH")} หรือไม่?`)) {
                                window.location.href = `/payment/additional-charges/${activeBooking._id}`;
                              }
                            }}
                            style={{
                              width: "100%",
                              padding: "10px 14px",
                              background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                              color: "white",
                              border: "none",
                              borderRadius: "6px",
                              fontSize: "13px",
                              fontWeight: "600",
                              cursor: "pointer",
                              transition: "all 0.3s ease",
                              boxShadow: "0 3px 10px rgba(245, 158, 11, 0.3)"
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.transform = "translateY(-2px)";
                              e.target.style.boxShadow = "0 5px 14px rgba(245, 158, 11, 0.4)";
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.transform = "translateY(0)";
                              e.target.style.boxShadow = "0 3px 10px rgba(245, 158, 11, 0.3)";
                            }}
                          >
                            💳 ชำระค่าบริการเพิ่มเติม
                          </button>
                        </div>
                      );
                    })()}

                    {/* ❌ Cancel Reservation Button - Show for confirmed bookings */}
                    {(() => {
                      const activeBooking = findPetBooking(pet._id);
                      if (!activeBooking || activeBooking.status !== 'confirmed') {
                        return null;
                      }

                      const refundInfo = (() => {
                        const now = new Date();
                        const checkIn = new Date(activeBooking.checkInDate);
                        const millisecondsPerDay = 1000 * 60 * 60 * 24;
                        const daysRemaining = Math.ceil((checkIn - now) / millisecondsPerDay);
                        
                        let refundPercentage = 0;
                        if (daysRemaining >= 10) {
                          refundPercentage = 100;
                        } else if (daysRemaining >= 4) {
                          refundPercentage = 50;
                        }
                        
                        const baseAmount = getRefundBaseAmount(activeBooking);
                        const refundAmount = Math.round((baseAmount * refundPercentage) / 100);
                        return { percentage: refundPercentage, amount: refundAmount, daysRemaining, baseAmount };
                      })();

                      return (
                        <div style={{ marginTop: "12px" }}>
                          {refundInfo && (
                            <div style={{
                              padding: "10px",
                              background: "#fef3c7",
                              borderRadius: "8px",
                              marginBottom: "8px",
                              fontSize: "12px",
                              color: "#78350f"
                            }}>
                              <p style={{ margin: "0 0 4px 0", fontWeight: "bold" }}>💸 หากยกเลิก:</p>
                              <p style={{ margin: 0 }}>จะได้คืน: ฿{refundInfo.amount.toLocaleString("th-TH")} ({refundInfo.percentage}%)</p>
                              <p style={{ margin: "4px 0 0 0" }}>จากยอดชำระ: ฿{refundInfo.baseAmount.toLocaleString("th-TH")}</p>
                              <p style={{ margin: "4px 0 0 0", fontSize: "11px" }}>{refundInfo.daysRemaining} วันก่อนการจอง</p>
                            </div>
                          )}
                          <button
                            onClick={() => handleCancellationClick(activeBooking, refundInfo)}
                            style={{
                              width: "100%",
                              padding: "12px 16px",
                              background: "linear-gradient(135deg, #dc2626 0%, #991b1b 100%)",
                              color: "white",
                              border: "none",
                              borderRadius: "8px",
                              fontSize: "14px",
                              fontWeight: "bold",
                              cursor: "pointer",
                              transition: "all 0.3s ease",
                              boxShadow: "0 4px 12px rgba(220, 38, 38, 0.3)",
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.transform = "translateY(-2px)";
                              e.target.style.boxShadow = "0 6px 16px rgba(220, 38, 38, 0.4)";
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.transform = "translateY(0)";
                              e.target.style.boxShadow = "0 4px 12px rgba(220, 38, 38, 0.3)";
                            }}
                          >
                            ❌ ยกเลิกการจอง
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
              );
            })}

            {/* 🆕 Pending Bookings Awaiting Approval Section (After Payment) */}
            {allBookings.filter(b => b.status === 'pending' && b.paymentStatus === 'paid').length > 0 && (
              <div style={{
                marginTop: "40px",
                paddingTop: "20px",
                borderTop: "2px solid #e5e7eb"
              }}>
                <h3 style={{
                  fontSize: "18px",
                  fontWeight: "600",
                  marginBottom: "20px",
                  color: "#f59e0b",
                  textAlign: "center"
                }}>
                  💳 รอการอนุมัติจากแอดมิน ({allBookings.filter(b => b.status === 'pending' && b.paymentStatus === 'paid').length})
                </h3>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                  gap: "20px"
                }}>
                  {allBookings.filter(b => b.status === 'pending' && b.paymentStatus === 'paid').map((booking) => (
                    <div
                      key={booking._id}
                      style={{
                        background: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
                        border: "2px solid #fbbf24",
                        borderRadius: "12px",
                        borderLeft: "6px solid #f59e0b",
                        padding: "16px",
                        boxShadow: "0 4px 12px rgba(245, 158, 11, 0.2)",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                        <span style={{ fontSize: "20px" }}>
                          {booking.pet?.type === "dog" ? "🐕" : "🐱"}
                        </span>
                        <div style={{ flex: 1 }}>
                          <h4 style={{ margin: "0 0 4px 0", fontSize: "14px", fontWeight: "bold", color: "#1a1a1a" }}>
                            {booking.pet?.name || "Pet"}
                          </h4>
                          <p style={{ margin: 0, fontSize: "11px", color: "#666" }}>
                            Booking ID: #{booking._id.slice(-6)}
                          </p>
                        </div>
                        <span style={{
                          padding: "6px 12px",
                          background: "#f59e0b",
                          color: "white",
                          borderRadius: "20px",
                          fontSize: "11px",
                          fontWeight: "bold",
                          whiteSpace: "nowrap"
                        }}>
                          💳 จ่ายแล้ว
                        </span>
                      </div>

                      <div style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "10px",
                        marginBottom: "12px",
                        fontSize: "12px"
                      }}>
                        <div style={{ background: "white", padding: "8px", borderRadius: "6px", border: "1px solid #fbbf24" }}>
                          <p style={{ margin: "0 0 2px 0", fontSize: "10px", color: "#666", fontWeight: "600" }}>📍 เข้าฝาก</p>
                          <p style={{ margin: 0, fontWeight: "bold", color: "#1a1a1a" }}>
                            {new Date(booking.checkInDate).toLocaleDateString("th-TH", { month: "short", day: "numeric" })}
                          </p>
                          <p style={{ margin: "2px 0 0 0", fontSize: "10px", color: "#666" }}>
                            {booking.checkInTime || new Date(booking.checkInDate).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                        <div style={{ background: "white", padding: "8px", borderRadius: "6px", border: "1px solid #fbbf24" }}>
                          <p style={{ margin: "0 0 2px 0", fontSize: "10px", color: "#666", fontWeight: "600" }}>📍 ออก</p>
                          <p style={{ margin: 0, fontWeight: "bold", color: "#1a1a1a" }}>
                            {new Date(booking.checkOutDate).toLocaleDateString("th-TH", { month: "short", day: "numeric" })}
                          </p>
                          <p style={{ margin: "2px 0 0 0", fontSize: "10px", color: "#666" }}>
                            {booking.checkOutTime || new Date(booking.checkOutDate).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                      </div>

                      {booking.zone && (
                        <div style={{
                          background: "white",
                          padding: "8px 12px",
                          borderRadius: "6px",
                          border: "1px solid #fbbf24",
                          marginBottom: "12px",
                          fontSize: "12px",
                          textAlign: "center"
                        }}>
                          <p style={{ margin: 0, fontWeight: "bold", color: "#1a1a1a" }}>
                            🏨 {booking.zone?.zoneName || "Zone"}
                          </p>
                        </div>
                      )}

                      <div style={{
                        background: "white",
                        padding: "12px",
                        borderRadius: "6px",
                        border: "1px solid #fbbf24",
                        marginBottom: "12px",
                      }}>
                        <p style={{ margin: "0 0 8px 0", fontSize: "11px", color: "#666", fontWeight: "600" }}>
                          💰 ราคา
                        </p>
                        <p style={{ margin: 0, fontSize: "16px", fontWeight: "bold", color: "#1a1a1a" }}>
                          ฿{booking.totalPrice?.toLocaleString("th-TH") || "0"}
                        </p>
                      </div>

                      <div style={{
                        background: "#fff3cd",
                        padding: "10px",
                        borderRadius: "6px",
                        border: "1px solid #ffc107",
                        textAlign: "center",
                        fontSize: "12px",
                        color: "#856404",
                        fontWeight: "bold"
                      }}>
                        ⏳ รอการอนุมัติจากแอดมิน...
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
      </div>

      {/* Add/Edit Pet Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                {isEditMode
                  ? "✏️ แก้ไขข้อมูลสัตว์เลี้ยง"
                  : "➕ เพิ่มสัตว์เลี้ยงใหม่"}
              </h2>
              <button className="modal-close" onClick={closeModal}>
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="modal-body">
                {/* รูปภาพสัตว์เลี้ยง */}
                <div className="form-section">
                  <h3 className="form-section-title">📷 รูปภาพสัตว์เลี้ยง</h3>
                  <div className="image-upload-wrapper">
                    {petImagePreview ? (
                      <div className="image-preview-modal">
                        <img src={petImagePreview} alt="Pet Preview" />
                        <button
                          type="button"
                          className="remove-image-btn"
                          onClick={() => {
                            setPetImage("");
                            setPetImagePreview("");
                          }}
                        >
                          ✕ ลบรูป
                        </button>
                      </div>
                    ) : (
                      <label className="upload-label-modal">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePetImageChange}
                          style={{ display: "none" }}
                        />
                        <div className="upload-placeholder-modal">
                          <span className="upload-icon">📷</span>
                          <p>คลิกเพื่อเลือกรูปภาพ</p>
                        </div>
                      </label>
                    )}
                  </div>
                </div>

                {/* ข้อมูลพื้นฐาน */}
                <div className="form-section">
                  <h3 className="form-section-title">📝 ข้อมูลพื้นฐาน</h3>
                  <div className="form-grid-2col">
                    <div className="form-group">
                      <label>
                        ชื่อ <span className="required">*</span>
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="เช่น หมีขาว"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        ประเภท <span className="required">*</span>
                      </label>
                      <select
                        name="type"
                        value={formData.type}
                        onChange={handleChange}
                      >
                        <option value="dog">🐕 สุนัข</option>
                        <option value="cat">🐈 แมว</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>พันธุ์</label>
                      <input
                        type="text"
                        name="species"
                        value={formData.species}
                        onChange={handleChange}
                        placeholder="เช่น Golden Retriever"
                      />
                    </div>

                    <div className="form-group">
                      <label>เพศ</label>
                      <select
                        name="gender"
                        value={formData.gender}
                        onChange={handleChange}
                      >
                        <option value="unknown">ไม่ระบุ</option>
                        <option value="male">♂ ผู้</option>
                        <option value="female">♀ เมีย</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>
                        ปีเกิด <span className="required">*</span>
                      </label>
                      <input
                        type="number"
                        name="birthYear"
                        value={formData.birthYear}
                        onChange={handleChange}
                        min="1900"
                        max={new Date().getFullYear()}
                        required
                      />
                      <span className="form-hint">
                        อายุ: {calculateAge(formData.birthYear)} ปี
                      </span>
                    </div>

                    <div className="form-group">
                      <label>
                        น้ำหนัก (กก.) <span className="required">*</span>
                      </label>
                      <input
                        type="number"
                        name="weight"
                        value={formData.weight}
                        onChange={handleChange}
                        placeholder="เช่น 5.5"
                        step="0.1"
                        min="0"
                        required
                      />
                    </div>

                    <div className="form-group full-width">
                      <label>สี</label>
                      <input
                        type="text"
                        name="color"
                        value={formData.color}
                        onChange={handleChange}
                        placeholder="เช่น น้ำตาล, ขาวดำ"
                      />
                    </div>
                  </div>
                </div>

                {/* ข้อมูลสุขภาพ */}
                <div className="form-section">
                  <h3 className="form-section-title">🏥 ข้อมูลสุขภาพ</h3>

                  <div className="form-group">
                    <label>อาหารที่แพ้</label>
                    <input
                      type="text"
                      name="allergies"
                      value={formData.allergies}
                      onChange={handleChange}
                      placeholder="เช่น ไก่, นม, ข้าวสาลี (คั่นด้วยจุลภาค)"
                    />
                    <span className="form-hint">
                      กรอกหลายรายการโดยคั่นด้วยเครื่องหมายจุลภาค (,)
                    </span>
                  </div>

                  <div className="form-group">
                    <label>หมายเหตุด้านสุขภาพ</label>
                    <textarea
                      name="healthNotes"
                      value={formData.healthNotes}
                      onChange={handleChange}
                      placeholder="เช่น ประวัติการเจ็บป่วย, โรคประจำตัว"
                      rows="3"
                    />
                  </div>

                  <div className="form-group">
                    <label>ความต้องการพิเศษ</label>
                    <textarea
                      name="specialNeeds"
                      value={formData.specialNeeds}
                      onChange={handleChange}
                      placeholder="เช่น ต้องการการดูแลเป็นพิเศษ, ต้องกินยาประจำ"
                      rows="3"
                    />
                  </div>
                </div>

                {/* เอกสารวัคซีน */}
                <div className="form-section">
                  <h3 className="form-section-title">📄 เอกสารวัคซีน ({vaccineImages.length}/5)</h3>
                  <div className="document-grid">
                    {vaccinePreview.map((preview, index) => (
                      <div key={index} className="document-preview">
                        {(typeof preview === 'string' && (preview.endsWith('.pdf') || preview.includes('application/pdf'))) ? (
                          <div className="pdf-preview">
                            <span className="pdf-icon">📄</span>
                            <p className="text-sm">เอกสาร PDF {index + 1}</p>
                          </div>
                        ) : (
                          <img 
                            src={preview} 
                            alt={`เอกสารวัคซีน ${index + 1}`} 
                            className="preview-image"
                            onError={(e) => {
                              console.error("Error loading image preview:", preview);
                              e.target.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Ctext x='50%25' y='50%25' text-anchor='middle' dy='.3em' font-size='16'%3E📄%3C/text%3E%3C/svg%3E";
                            }}
                          />
                        )}
                        <button
                          type="button"
                          className="remove-document-btn"
                          onClick={() => {
                            setVaccineImages(prev => prev.filter((_, i) => i !== index));
                            setVaccinePreview(prev => prev.filter((_, i) => i !== index));
                          }}
                        >
                          ✕ ลบเอกสาร
                        </button>
                      </div>
                    ))}
                    
                    {vaccineImages.length < 5 && (
                      <label className="upload-label-modal">
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={handleVaccineDocChange}
                          multiple
                          style={{ display: "none" }}
                        />
                        <div className="upload-placeholder-modal">
                          <span className="upload-icon">📄</span>
                          <p>คลิกเพื่อเพิ่มเอกสาร ({5 - vaccineImages.length} ไฟล์)</p>
                          <small className="text-gray-500">รองรับไฟล์รูปภาพและ PDF (สามารถเลือกหลายไฟล์พร้อมกันได้)</small>
                        </div>
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={closeModal}
                  disabled={modalLoading}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="btn-submit"
                  disabled={modalLoading}
                >
                  {modalLoading ? (
                    <>
                      <span className="spinner"></span>
                      กำลังบันทึก...
                    </>
                  ) : isEditMode ? (
                    "✨ อัพเดตข้อมูล"
                  ) : (
                    "💾 บันทึกข้อมูล"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      <BookingModal
        isOpen={showBookingModal}
        onClose={closeBookingModal}
        pet={selectedPetForBooking}
        onBookingSuccess={handleBookingSuccess}
      />

      {/* 🆕 Payment Modal - for full payment (100%) system */}
      <PaymentModal
        isOpen={showPaymentModal}
        onClose={closePaymentModal}
        booking={pendingPaymentBooking}
        onPaymentSuccess={() => {
          setShowPaymentModal(false);
          setPendingPaymentBooking(null);
          setSuccess("✅ ชำระเงินสำเร็จ! การจองของคุณได้รับการยืนยันแล้ว");
          
          // Send payment notification via websocket to user
          if (socket && socket.connected) {
            socket.emit("payment_notification", {
              type: "payment_completed",
              message: "ชำระเงินสำเร็จ! การจองได้รับการยืนยันแล้ว"
            });
            console.log("📤 Payment notification sent via socket");
          }
          
          setTimeout(() => setSuccess(""), 5000);
          fetchBookings(); // Refresh bookings to show payment confirmation
        }}
      />

      {/* Cancellation Confirmation Modal */}
      <CancellationConfirmModal
        isOpen={showCancellationModal}
        onClose={() => setShowCancellationModal(false)}
        booking={bookingToCancel}
        refundInfo={refundInfoForCancellation}
        onCancellationSuccess={handleCancellationSuccess}
      />
    </div>
  );
};

// Countdown Display Component
const CountdownDisplay = ({ endDate }) => {
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false,
  });

  useEffect(() => {
    const calculateCountdown = () => {
      const now = new Date();
      const end = new Date(endDate);
      const diff = end - now;

      if (diff <= 0) {
        setCountdown({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          isExpired: true,
        });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor(
        (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
      );
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setCountdown({
        days,
        hours,
        minutes,
        seconds,
        isExpired: false,
      });
    };

    calculateCountdown();
    const interval = setInterval(calculateCountdown, 1000);

    return () => clearInterval(interval);
  }, [endDate]);

  if (countdown.isExpired) {
    return (
      <p style={{ color: "#dc2626", fontWeight: "bold", fontSize: "14px" }}>
        ✓ สัตว์เลี้ยงของคุณพร้อมที่จะนำกลับบ้านแล้ว!
      </p>
    );
  }

  return (
    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
      <span
        style={{
          padding: "8px 12px",
          background: "#dcfce7",
          color: "#166534",
          borderRadius: "6px",
          fontSize: "13px",
          fontWeight: "bold",
        }}
      >
        📅 {countdown.days} วัน
      </span>
      <span
        style={{
          padding: "8px 12px",
          background: "#fef3c7",
          color: "#92400e",
          borderRadius: "6px",
          fontSize: "13px",
          fontWeight: "bold",
        }}
      >
        ⏰ {String(countdown.hours).padStart(2, "0")}:
        {String(countdown.minutes).padStart(2, "0")}:
        {String(countdown.seconds).padStart(2, "0")}
      </span>
    </div>
  );
};

export default YourPets;


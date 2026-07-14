import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "../../contexts/UserContext";
import { useSocket } from "../../hooks/useSocket";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const STATUS_OPTIONS = [
  { value: "กิน", icon: "🍖", title: "กำลังกิน" },
  { value: "เล่น", icon: "🎾", title: "กำลังเล่น" },
  { value: "นอน", icon: "😴", title: "กำลังนอน" },
  { value: "อาบน้ำ", icon: "🛁", title: "กำลังอาบน้ำ" },
  { value: "เดิน", icon: "🚶", title: "กำลังเดินเล่น" }
];

const STATUS_MESSAGE = {
  กิน: "สัตว์เลี้ยงของคุณกำลังกินอาหารอยู่", 
  เล่น: "สัตว์เลี้ยงของคุณกำลังเล่นอยู่",
  นอน: "สัตว์เลี้ยงของคุณกำลังนอนหลับอยู่", 
  อาบน้ำ: "สัตว์เลี้ยงของคุณกำลังอาบน้ำอยู่",
  เดิน: "สัตว์เลี้ยงของคุณกำลังเดินเล่นอยู่"
};

const STATUS_COLOR = {
  กิน: "bg-orange-100 text-orange-800",
  เล่น: "bg-blue-100 text-blue-700",
  นอน: "bg-purple-100 text-purple-700",
  อาบน้ำ: "bg-teal-100 text-teal-700",
  เดิน: "bg-emerald-100 text-emerald-700"
};

const formatTime = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
};

const formatDate = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
};

const getRelativeTime = (value) => {
  if (!value) return "-";
  const now = Date.now();
  const target = new Date(value).getTime();
  if (Number.isNaN(target)) return "-";
  const diff = now - target;
  if (diff < 60000) return "ภายใน 1 นาที";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`;
  const days = Math.floor(hours / 24);
  return `${days} วันที่แล้ว`;
};

const getUpdatedByLabel = (value) => {
  if (value === "admin") return "แอดมิน";
  if (value === "staff") return "พนักงาน";
  return "ระบบ";
};

const hasActiveOverride = (petStatus) => {
  if (!petStatus?.manualOverride) return false;
  if (!petStatus.manualOverrideUntil) return false;
  return new Date(petStatus.manualOverrideUntil) > new Date();
};

const PetStatusManagement = () => {
  const { user } = useUser();
  const userId = user?._id || user?.id;
  const { socket } = useSocket(userId);

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState({});

  const mergeBooking = useCallback((existing, incoming) => {
    if (!existing) {
      return incoming;
    }
    return {
      ...existing,
      ...incoming,
      pet: incoming.pet || existing.pet,
      customer: incoming.customer || existing.customer,
      zone: incoming.zone !== undefined ? incoming.zone : existing.zone,
      status: incoming.status || existing.status,
      petStatus: incoming.petStatus || existing.petStatus,
      checkInDate: incoming.checkInDate || existing.checkInDate,
      checkInTime: incoming.checkInTime || existing.checkInTime,
      lastUpdated: incoming.lastUpdated || existing.lastUpdated,
    };
  }, []);

  const updateBookingInState = useCallback((incoming) => {
    if (!incoming?._id) return;
    setBookings((prev) => {
      const index = prev.findIndex((item) => item._id === incoming._id);
      const merged = mergeBooking(index >= 0 ? prev[index] : null, incoming);
      if (merged.status && merged.status !== "checked-in") {
        return prev.filter((item) => item._id !== incoming._id);
      }
      if (index === -1) {
        return [merged, ...prev].sort((a, b) => {
          const timeA = new Date(a.petStatus?.lastUpdated || a.lastUpdated || a.checkInDate).getTime();
          const timeB = new Date(b.petStatus?.lastUpdated || b.lastUpdated || b.checkInDate).getTime();
          return timeB - timeA;
        });
      }
      const next = [...prev];
      next[index] = merged;
      return next.sort((a, b) => {
        const timeA = new Date(a.petStatus?.lastUpdated || a.lastUpdated || a.checkInDate).getTime();
        const timeB = new Date(b.petStatus?.lastUpdated || b.lastUpdated || b.checkInDate).getTime();
        return timeB - timeA;
      });
    });
  }, [mergeBooking]);

  const fetchStatuses = useCallback(async () => {
    try {
      setError("");
      if (!loading) {
        setRefreshing(true);
      }
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API_BASE_URL}/api/pets/checked-in`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data.success) {
        const items = response.data.data?.bookings || [];
        items.sort((a, b) => {
          const timeA = new Date(a.petStatus?.lastUpdated || a.lastUpdated || a.checkInDate).getTime();
          const timeB = new Date(b.petStatus?.lastUpdated || b.lastUpdated || b.checkInDate).getTime();
          return timeB - timeA;
        });
        setBookings(items);
      } else {
        setError("ไม่สามารถโหลดข้อมูลสัตว์เลี้ยงได้");
      }
    } catch (err) {
      setError("ไม่สามารถโหลดข้อมูลสัตว์เลี้ยงได้");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loading]);

  useEffect(() => {
    fetchStatuses();
  }, [fetchStatuses]);

  useEffect(() => {
    if (!socket) return undefined;
    const handlePetUpdate = ({ event, payload }) => {
      if (event !== "pet-status-updated") return;
      if (!payload) return;
      const { bookingId, petStatus, pet, customer, zone, status } = payload;
      if (!bookingId) return;
      updateBookingInState({
        _id: bookingId,
        petStatus,
        pet,
        customer,
        zone,
        status,
        lastUpdated: petStatus?.lastUpdated,
      });
    };
    socket.on("pet:update", handlePetUpdate);
    return () => {
      socket.off("pet:update", handlePetUpdate);
    };
  }, [socket, updateBookingInState]);

  const handleStatusChange = useCallback(async (booking, status) => {
    if (!booking?._id) return;
    if (booking.petStatus?.currentStatus === status && hasActiveOverride(booking.petStatus)) {
      return;
    }
    setUpdating((prev) => ({ ...prev, [booking._id]: true }));
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API_BASE_URL}/api/bookings/${booking._id}/update-pet-status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        const petStatus = response.data.data?.petStatus;
        updateBookingInState({
          _id: booking._id,
          petStatus,
          status: booking.status,
          lastUpdated: petStatus?.lastUpdated,
        });
      } else {
        setError("ไม่สามารถอัปเดตสถานะได้");
      }
    } catch (err) {
      setError("ไม่สามารถอัปเดตสถานะได้");
    } finally {
      setUpdating((prev) => {
        const next = { ...prev };
        delete next[booking._id];
        return next;
      });
    }
  }, [updateBookingInState]);

  const summary = useMemo(() => {
    const total = bookings.length;
    const manual = bookings.filter((item) => hasActiveOverride(item.petStatus)).length;
    const counts = STATUS_OPTIONS.map((option) => ({
      value: option.value,
      icon: option.icon,
      count: bookings.filter((item) => item.petStatus?.currentStatus === option.value).length,
    }));
    return { total, manual, counts };
  }, [bookings]);

  const renderStatusButtons = (booking) => (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-4">
      {STATUS_OPTIONS.map((option) => {
        const isActive = booking.petStatus?.currentStatus === option.value;
        const isLoading = updating[booking._id];
        return (
          <button
            key={option.value}
            onClick={() => handleStatusChange(booking, option.value)}
            disabled={isLoading}
            className={`flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors border ${
              isActive
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-gray-600 border-gray-200 hover:border-blue-400"
            } ${isLoading ? "opacity-60 cursor-not-allowed" : ""}`}
          >
            <span>{option.icon}</span>
            <span>{option.value}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">🐾 จัดการสถานะสัตว์เลี้ยง</h1>
          <p className="text-gray-500 mt-2">ติดตามและอัปเดตกิจกรรมของสัตว์เลี้ยงที่กำลังฝากอยู่แบบเรียลไทม์</p>
        </div>
        <button
          onClick={fetchStatuses}
          disabled={refreshing}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
            refreshing ? "bg-gray-200 text-gray-500 cursor-not-allowed" : "bg-blue-600 text-white hover:bg-blue-700"
          }`}
        >
          {refreshing ? "กำลังรีเฟรช..." : "รีเฟรชข้อมูล"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">สัตว์เลี้ยงที่ฝากอยู่</p>
          <p className="text-3xl font-bold text-gray-800 mt-2">{summary.total}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">สถานะที่กำลังดูแลด้วยมือ</p>
          <p className="text-3xl font-bold text-gray-800 mt-2">{summary.manual}</p>
        </div>
        {summary.counts.map((item) => (
          <div key={item.value} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex items-center gap-3">
            <span className="text-2xl">{item.icon}</span>
            <div>
              <p className="text-sm text-gray-500">{item.value}</p>
              <p className="text-2xl font-semibold text-gray-800">{item.count}</p>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">{error}</div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-12 text-center">
          <div className="text-5xl mb-4">🐶</div>
          <h2 className="text-xl font-semibold text-gray-700">ยังไม่มีสัตว์เลี้ยงที่กำลังฝากอยู่</h2>
          <p className="text-gray-500 mt-2">เมื่อมีการเช็คอิน สัตว์เลี้ยงจะปรากฏที่นี่เพื่อให้คุณอัปเดตกิจกรรมได้ทันที</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {bookings.map((booking) => {
            const pet = booking.pet || {};
            const customer = booking.customer || {};
            const zone = booking.zone;
            const petStatus = booking.petStatus;
            const activeOverride = hasActiveOverride(petStatus);
            const statusValue = petStatus?.currentStatus;
            const statusStyle = STATUS_COLOR[statusValue] || "bg-gray-100 text-gray-700";
            return (
              <div key={booking._id} className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6 flex flex-col gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-blue-100 flex items-center justify-center text-3xl">
                    {pet.petImage ? (
                      <img src={pet.petImage} alt={pet.name || "pet"} className="w-full h-full object-cover" />
                    ) : (
                      <span>{pet.type === "cat" ? "🐱" : "🐶"}</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xl font-semibold text-gray-800">{pet.name || "ไม่ระบุชื่อ"}</h3>
                      {statusValue && (
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full ${statusStyle}`}>
                          <span>{STATUS_OPTIONS.find((item) => item.value === statusValue)?.icon || ""}</span>
                          <span>{statusValue}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-gray-500 text-sm mt-1">เจ้าของ: {customer.displayName || customer.username || "ไม่ทราบ"}</p>
                    <p className="text-gray-500 text-sm">โซน: {zone?.zoneName || "ไม่ระบุ"}</p>
                    <p className="text-gray-400 text-xs mt-1">เช็คอิน: {formatDate(booking.checkInDate)} เวลา {booking.checkInTime || formatTime(booking.actualCheckInTime)}</p>
                  </div>
                </div>

                <div className="rounded-xl bg-gray-50 border border-gray-100 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-500">อัปเดตล่าสุด</p>
                    <p className="text-sm font-medium text-gray-700">{formatTime(petStatus?.lastUpdated)}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-gray-400">{getRelativeTime(petStatus?.lastUpdated)}</p>
                    <p className="text-xs text-gray-400">โดย {getUpdatedByLabel(petStatus?.updatedBy)}</p>
                  </div>
                  {activeOverride && (
                    <div className="text-xs text-blue-600 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                      หยุดการอัปเดตอัตโนมัติถึง {formatTime(petStatus?.manualOverrideUntil)}
                    </div>
                  )}
                  <div className="text-sm text-gray-700 bg-white border border-gray-200 rounded-lg px-4 py-3">
                    {statusValue ? STATUS_MESSAGE[statusValue] : "ยังไม่มีข้อมูลสถานะ"}
                  </div>
                </div>

                {renderStatusButtons(booking)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PetStatusManagement;

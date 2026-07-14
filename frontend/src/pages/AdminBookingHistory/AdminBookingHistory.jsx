import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { th } from "date-fns/locale";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const numberFormatter = new Intl.NumberFormat("th-TH", {
  style: "currency",
  currency: "THB",
});

const getInitials = (name) => {
  if (!name) return "?";
  const parts = name.split(" ");
  return parts.map(part => part.charAt(0).toUpperCase()).join("").slice(0, 2);
};

const formatDate = (value, includeTime = false) => {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  
  const buddhistYear = date.getFullYear() + 543;
  const formatted = format(date, "d MMMM", { locale: th });
  
  if (includeTime) {
    const time = format(date, "HH:mm", { locale: th });
    return `${formatted} พ.ศ. ${buddhistYear} เวลา ${time} น.`;
  }
  
  return `${formatted} พ.ศ. ${buddhistYear}`;
};

const OwnerAvatar = ({ customer }) => {
  return (
    <div className="flex items-center gap-2">
      {customer?.customerAvatar ? (
        <img
          src={customer.customerAvatar}
          alt={customer.customerName}
          className="w-12 h-12 rounded-full object-cover"
        />
      ) : (
        <div className="w-12 h-12 rounded-full bg-gray-300 flex items-center justify-center">
          <span className="text-white font-bold text-sm">
            {getInitials(customer.customerName)}
          </span>
        </div>
      )}
      <span className="font-semibold text-gray-900">{customer.customerName || "ไม่ระบุ"}</span>
    </div>
  );
};

const PetAvatar = ({ pet }) => {
  if (!pet) return null;
  return (
    <div className="flex items-center gap-2">
      {pet.petPhoto ? (
        <img
          src={pet.petPhoto}
          alt={pet.petName}
          className="w-10 h-10 rounded-full object-cover"
        />
      ) : (
        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
          <span className="text-lg">
            {pet.petType === "dog" ? "🐕" : "🐈"}
          </span>
        </div>
      )}
      <span>{pet.petName || "สัตว์เลี้ยง"} ({pet.petType === "dog" ? "สุนัข" : "แมว"})</span>
    </div>
  );
};

const AdminBookingHistory = () => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(""); 
  const [filters, setFilters] = useState({
    customerName: "",
    petName: "",
    dateFrom: "",
    dateTo: "",
    minVisits: "",
    promotionEligible: "all",
    hasExtraCharge: "all",
  });
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailRecord, setDetailRecord] = useState(null);

  useEffect(() => {
    fetchHistory();
  }, [page, filters]);

  const filterParams = useMemo(() => {
    const params = {
      page,
      limit: 5,
    };
    if (filters.customerName.trim()) {
      params.customerName = filters.customerName.trim();
    }
    if (filters.petName.trim()) {
      params.petName = filters.petName.trim();
    }
    if (filters.dateFrom) {
      params.dateFrom = filters.dateFrom;
    }
    if (filters.dateTo) {
      params.dateTo = filters.dateTo;
    }
    if (filters.minVisits) {
      params.minVisits = filters.minVisits;
    }
    if (filters.promotionEligible !== "all") {
      params.promotionEligible = filters.promotionEligible;
    }
    if (filters.hasExtraCharge !== "all") {
      params.hasExtraCharge = filters.hasExtraCharge;
    }
    return params;
  }, [page, filters]);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setError("");
      const token = localStorage.getItem("token");
      const { data } = await axios.get(`${API_BASE_URL}/api/admin/booking-history`, {
        headers: { Authorization: `Bearer ${token}` },
        params: filterParams,
      });
      setEntries(data?.data || []);
      setPagination({
        total: data?.pagination?.total || 0,
        pages: data?.pagination?.pages || 1,
      });
    } catch (err) {
      console.error("Error fetching booking history:", err);
      setError(err.response?.data?.message || "ไม่สามารถโหลดประวัติได้");
    } finally {
      setLoading(false);
    }
  };

  const fetchDetail = async (historyId) => {
    try {
      setDetailLoading(true);
      setDetailOpen(true);
      setDetailRecord(null);
      const token = localStorage.getItem("token");
      const { data } = await axios.get(`${API_BASE_URL}/api/admin/booking-history/${historyId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDetailRecord(data?.data || null);
    } catch (err) {
      console.error("Error fetching history detail:", err);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const closeDetail = () => {
    setDetailOpen(false);
    setDetailRecord(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold text-gray-900">📊 ประวัติการใช้บริการลูกค้า</h2>
        <p className="text-sm text-gray-500">ติดตามจำนวนครั้งที่มาใช้บริการ ยอดใช้จ่าย และสิทธิ์โปรโมชั่นของลูกค้า</p>
      </div>

      <div className="bg-white rounded-xl shadow-md p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            value={filters.customerName}
            onChange={(e) => handleFilterChange("customerName", e.target.value)}
            className="border border-gray-300 rounded-lg px-4 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            placeholder="ค้นหาชื่อลูกค้า"
          />
          <input
            value={filters.petName}
            onChange={(e) => handleFilterChange("petName", e.target.value)}
            className="border border-gray-300 rounded-lg px-4 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            placeholder="ค้นหาชื่อสัตว์เลี้ยง"
          />
          <select
            value={filters.promotionEligible}
            onChange={(e) => handleFilterChange("promotionEligible", e.target.value)}
            className="border border-gray-300 rounded-lg px-4 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">ทั้งหมด</option>
            <option value="true">พร้อมรับโปรโมชั่น</option>
            <option value="false">ยังไม่ครบเกณฑ์</option>
          </select>
          <select
            value={filters.hasExtraCharge}
            onChange={(e) => handleFilterChange("hasExtraCharge", e.target.value)}
            className="border border-gray-300 rounded-lg px-4 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">ทั้งหมด</option>
            <option value="true">มีค่าบริการเพิ่มเติม</option>
            <option value="false">ไม่มีค่าบริการเพิ่มเติม</option>
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">จาก</span>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => handleFilterChange("dateFrom", e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 w-full"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">ถึง</span>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => handleFilterChange("dateTo", e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 w-full"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">จำนวนครั้งขั้นต่ำ</span>
            <input
              type="number"
              min="0"
              value={filters.minVisits}
              onChange={(e) => handleFilterChange("minVisits", e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 w-full"
              placeholder="เช่น 4"
            />
          </div>
          <button
            onClick={() => {
              setFilters({ customerName: "", petName: "", dateFrom: "", dateTo: "", minVisits: "", promotionEligible: "all", hasExtraCharge: "all" });
              setPage(1);
            }}
            className="border border-gray-300 rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
          >
            ล้างตัวกรอง
          </button>
        </div>
      </div>

      {loading && (
        <div className="bg-white rounded-xl shadow-md p-6 flex items-center justify-center">
          <div className="flex items-center gap-3 text-gray-500">
            <span className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></span>
            <span>กำลังโหลดข้อมูล...</span>
          </div>
        </div>
      )}

      {error && !loading && (
        <div className="bg-white rounded-xl shadow-md p-6 text-red-600">
          {error}
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="bg-white rounded-xl shadow-md p-6 text-center text-gray-500">
          ไม่พบข้อมูลที่ตรงกับเงื่อนไข
        </div>
      )}

      <div className="space-y-6">
        {entries.map((customer) => (
          <div
            key={customer.customerId || customer._id}
            className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 space-y-4"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <OwnerAvatar customer={customer} />
                  {customer.promotionEligible && (
                    <span className="px-3 py-1 text-xs font-semibold bg-emerald-100 text-emerald-600 rounded-full">
                      🎁 พร้อมรับโปรโมชั่น
                    </span>
                  )}
                  {customer.hasExtraCharge && (
                    <span className="px-3 py-1 text-xs font-semibold bg-orange-100 text-orange-600 rounded-full">
                      💰 มีค่าบริการเพิ่มเติม
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-500">📧 {customer.customerEmail || "-"}</p>
                <p className="text-sm text-gray-500">📞 {customer.customerPhone || "-"}</p>
              </div>
              <div className="flex gap-4">
                <div className="text-center bg-blue-50 rounded-xl px-4 py-2">
                  <p className="text-xs text-blue-500">จำนวนครั้ง</p>
                  <p className="text-lg font-semibold text-blue-700">{customer.totalVisits}</p>
                </div>
                <div className="text-center bg-amber-50 rounded-xl px-4 py-2">
                  <p className="text-xs text-amber-500">ยอดรวม</p>
                  <p className="text-lg font-semibold text-amber-600">{numberFormatter.format(customer.totalSpent || 0)}</p>
                </div>
                <div className="text-center bg-indigo-50 rounded-xl px-4 py-2">
                  <p className="text-xs text-indigo-500">ล่าสุด</p>
                  <p className="text-lg font-semibold text-indigo-600">{formatDate(customer.lastVisitDate)}</p>
                </div>
              </div>
            </div>

            <div className="border-t border-gray-100"></div>

            <div className="space-y-3">
              {customer.histories?.slice(0, 5).map((history) => (
                <div
                  key={history._id}
                  className="bg-gray-50 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                >
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-gray-800">
                      #{history.bookingNumber || "-"}
                    </p>
                    <div>
                      <PetAvatar pet={{
                        petName: history.petName,
                        petType: history.petType,
                        petPhoto: history.petPhoto
                      }} />
                    </div>
                    <p className="text-xs text-gray-500">
                      {formatDate(history.checkInDate)} - {formatDate(history.checkOutDate)}
                    </p>
                    <p className="text-xs text-gray-400">
                      บริการทั้งหมด {history.numberOfNights || 0} คืน | {numberFormatter.format(history.pricing?.totalAmount || 0)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500">
                      ครั้งที่ {history.visitNumber || 0}
                    </span>
                    <button
                      onClick={() => fetchDetail(history._id)}
                      className="px-4 py-2 text-sm font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50"
                    >
                      ดูรายละเอียด
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {customer.histories && customer.histories.length > 5 && (
              <p className="text-xs text-gray-400">แสดง 5 รายการล่าสุดจากทั้งหมด {customer.histories.length}</p>
            )}
          </div>
        ))}
      </div>

      {entries.length > 0 && (
        <div className="flex items-center justify-between bg-white rounded-xl shadow-md p-4">
          <div className="text-sm text-gray-500">
            หน้า {page} จาก {Math.max(pagination.pages, 1)} • ทั้งหมด {pagination.total} ลูกค้า
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
              disabled={page === 1}
              className={`px-4 py-2 text-sm rounded-lg border ${page === 1 ? 'text-gray-300 border-gray-200' : 'text-gray-600 border-gray-300 hover:bg-gray-100'}`}
            >
              ก่อนหน้า
            </button>
            <button
              onClick={() => setPage((prev) => Math.min(prev + 1, pagination.pages || 1))}
              disabled={page >= (pagination.pages || 1)}
              className={`px-4 py-2 text-sm rounded-lg border ${page >= (pagination.pages || 1) ? 'text-gray-300 border-gray-200' : 'text-gray-600 border-gray-300 hover:bg-gray-100'}`}
            >
              ถัดไป
            </button>
          </div>
        </div>
      )}

      {detailOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold text-gray-900">รายละเอียดการจอง</h3>{/*แก้*/}
              <button
                onClick={closeDetail}
                className="text-gray-400 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            {detailLoading && (
              <div className="flex items-center gap-2 text-gray-500">
                <span className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></span>
                <span>กำลังโหลด...</span>
              </div>
            )}

            {!detailLoading && detailRecord && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                    <p className="text-sm font-semibold text-gray-600">👤 ลูกค้า</p>
                    <OwnerAvatar customer={{ customerName: detailRecord.customerName, customerAvatar: detailRecord.customerAvatar }} />
                    <div className="space-y-1">
                      <p className="text-xs text-gray-500">📧 {detailRecord.customerEmail || "-"}</p>
                      <p className="text-xs text-gray-500">📞 {detailRecord.customerPhone || "-"}</p>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                    <p className="text-sm font-semibold text-gray-600">🐾 สัตว์เลี้ยง</p>
                    <PetAvatar pet={{
                      petName: detailRecord.petName,
                      petType: detailRecord.petType,
                      petPhoto: detailRecord.petPhoto
                    }} />
                    <div className="space-y-1 text-xs text-gray-500">
                      <p>น้ำหนัก: {detailRecord.petWeight || "-"} กก.</p>
                      <p>สายพันธุ์: {detailRecord.petBreed || "-"}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded-xl p-4 space-y-2">
                    <p className="text-sm font-semibold text-blue-700">📅 ช่วงเวลาใช้บริการ</p>
                    <div className="space-y-1">
                      <p className="text-xs text-blue-600">เช็คอิน: {formatDate(detailRecord.checkInDate, true)}</p>
                      <p className="text-xs text-blue-600">เช็คเอาท์: {formatDate(detailRecord.checkOutDate, true)}</p>
                    </div>
                    <p className="text-xs text-blue-500 pt-1 border-t border-blue-100">รวม {detailRecord.numberOfNights || 0} คืน</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-4 space-y-2">
                    <p className="text-sm font-semibold text-amber-700">🏨 ห้องพัก</p>
                    <p className="text-sm font-semibold text-amber-600">{detailRecord.roomNumber || detailRecord.roomType || "-"}</p>
                    <p className="text-xs text-amber-500">เลขที่การจอง: #{detailRecord.bookingNumber || "-"}</p>
                  </div>
                </div>

                <div className="bg-white border border-gray-100 rounded-xl p-6 space-y-4">
                  <p className="font-semibold text-gray-800 text-lg">📋 รายละเอียดค่าใช้จ่าย</p>

                  <div className="space-y-4">
                    {/* Base Room Cost */}
                    <div className="pb-3 border-b border-gray-100">
                      <p className="text-sm font-semibold text-gray-700 mb-2">🏠 ค่าห้องพัก (ต้นทุนหลัก)</p>
                      <div className="ml-4 space-y-1 text-sm text-gray-600">
                        <div className="flex justify-between">
                          <span>ราคา:</span>
                          <span>{numberFormatter.format((detailRecord.pricing?.roomTotal || 0) / (detailRecord.numberOfNights || 1))} บาท/คืน × {detailRecord.numberOfNights || 0} คืน</span>
                        </div>
                        <div className="flex justify-between font-semibold text-gray-900">
                          <span>รวม:</span>
                          <span>{numberFormatter.format(detailRecord.pricing?.roomTotal || 0)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Additional Costs Added */}
                    {(detailRecord.pricing?.addonServices?.length > 0 || detailRecord.pricing?.lateFee) && (
                      <div className="pb-3 border-b border-gray-100">
                        <p className="text-sm font-semibold text-orange-600 mb-2">➕ ค่าบริการเพิ่มเติม</p>
                        <div className="ml-4 space-y-1">
                          {detailRecord.pricing?.addonServices?.map((service, idx) => (
                            <div key={`${service.serviceId || idx}-${idx}`} className="flex justify-between text-sm text-gray-600">
                              <span>- {service.serviceName || "บริการเสริม"}</span>
                              <span className="text-orange-600 font-medium">+{numberFormatter.format(service.price || 0)}</span>
                            </div>
                          ))}
                          {detailRecord.pricing?.lateFee && (
                            <div className="flex justify-between text-sm text-red-600">
                              <span>- ค่ามาสาย</span>
                              <span className="font-medium">+{numberFormatter.format(detailRecord.pricing.lateFee)}</span>
                            </div>
                          )}
                          <div className="flex justify-between font-semibold text-orange-700 pt-1 border-t border-gray-100">
                            <span>รวมค่าบริการเพิ่มเติม:</span>
                            <span>{numberFormatter.format((detailRecord.pricing?.addonTotal || 0) + (detailRecord.pricing?.lateFee || 0))}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Extra Charges (Added by Staff/Admin) */}
                    {detailRecord.additionalCharges && detailRecord.additionalCharges.length > 0 && (
                      <div className="pb-3 border-b border-gray-100">
                        <p className="text-sm font-semibold text-purple-600 mb-2">💳 ค่าบริการพิเศษ (เพิ่มโดยเจ้าหน้าที่)</p>
                        <div className="ml-4 space-y-2">
                          {detailRecord.additionalCharges.map((charge, idx) => (
                            <div key={`charge-${idx}`} className="bg-white rounded-lg p-3 border border-purple-100">
                              <div className="flex justify-between items-start">
                                <div className="flex-1">
                                  <span className="text-sm font-medium text-gray-800">{charge.reason}</span>
                                  {charge.note && (
                                    <p className="text-xs text-gray-500 mt-1">หมายเหตุ: {charge.note}</p>
                                  )}
                                  <div className="text-xs text-gray-400 mt-1">
                                    เพิ่มโดย: {charge.createdByName || 'ระบบ'} ({charge.createdByRole || '-'})
                                    {charge.createdAt && ` • ${formatDate(charge.createdAt, true)}`}
                                  </div>
                                  {charge.status === 'paid' && charge.paidByName && (
                                    <div className="text-xs text-green-600 mt-1">
                                      ชำระแล้วโดย: {charge.paidByName}
                                      {charge.paidAt && ` • ${formatDate(charge.paidAt, true)}`}
                                    </div>
                                  )}
                                </div>
                                <div className="text-right ml-3">
                                  <span className={`text-sm font-semibold ${
                                    charge.status === 'paid' ? 'text-green-600' : 
                                    charge.status === 'void' ? 'text-gray-400 line-through' : 
                                    'text-purple-600'
                                  }`}>
                                    +{numberFormatter.format(charge.amount || 0)}
                                  </span>
                                  <div className={`text-xs mt-1 px-2 py-0.5 rounded-full inline-block ${
                                    charge.status === 'paid' ? 'bg-green-100 text-green-700' :
                                    charge.status === 'void' ? 'bg-gray-100 text-gray-500' :
                                    'bg-yellow-100 text-yellow-700'
                                  }`}>
                                    {charge.status === 'paid' ? 'ชำระแล้ว' : 
                                     charge.status === 'void' ? 'ยกเลิก' : 'รอชำระ'}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                          <div className="flex justify-between font-semibold text-purple-700 pt-1 border-t border-purple-100">
                            <span>รวมค่าบริการพิเศษ:</span>
                            <span>+{numberFormatter.format(
                              detailRecord.additionalCharges
                                .filter(c => c.status !== 'void')
                                .reduce((sum, c) => sum + (c.amount || 0), 0)
                            )}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Promotions/Discounts Deducted */}
                    {detailRecord.pricing?.promotions?.length > 0 && (
                      <div className="pb-3 border-b border-gray-100">
                        <p className="text-sm font-semibold text-green-600 mb-2">➖ โปรโมชั่นและส่วนลด</p>
                        <div className="ml-4 space-y-1">
                          {detailRecord.pricing.promotions.map((promo, idx) => (
                            <div key={`promo-${idx}`} className="flex justify-between text-sm text-gray-600">
                              <span>- {promo.name || "ส่วนลด"}</span>
                              <span className="text-green-600 font-medium">-{numberFormatter.format(promo.amount || 0)}</span>
                            </div>
                          ))}
                          <div className="flex justify-between font-semibold text-green-700 pt-1 border-t border-gray-100">
                            <span>รวมส่วนลด:</span>
                            <span>-{numberFormatter.format(detailRecord.pricing?.promotionTotal || 0)}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Subtotal Before Tax/Discounts */}
                    <div className="pb-3 border-b border-gray-100 bg-gray-50 rounded-lg p-3">
                      <div className="flex justify-between items-center">
                        <p className="text-sm font-medium text-gray-700">ยอดรวมก่อนส่วนลด:</p>
                        <p className="text-lg font-semibold text-gray-900">
                          {numberFormatter.format(
                            (detailRecord.pricing?.roomTotal || 0) + 
                            (detailRecord.pricing?.addonTotal || 0) + 
                            (detailRecord.pricing?.lateFee || 0) +
                            (detailRecord.additionalCharges?.filter(c => c.status !== 'void').reduce((sum, c) => sum + (c.amount || 0), 0) || 0)
                          )}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-100">
                    <div className="flex justify-between items-center">
                      <p className="font-semibold text-gray-900">💰 ยอดรวมสุทธิ (หลังหักส่วนลด)</p>
                      <p className="text-2xl font-bold text-blue-600">{numberFormatter.format(detailRecord.pricing?.totalAmount || 0)}</p>
                    </div>
                  </div>
                </div>

                {detailRecord.specialNotes && (
                  <div className="bg-gray-50 rounded-xl p-4 text-sm text-gray-600">
                    <p className="font-semibold text-gray-800 mb-1">หมายเหตุ</p>
                    <p>{detailRecord.specialNotes}</p>
                  </div>
                )}

                <div className="flex justify-end gap-3">
                  <button className="px-4 py-2 text-sm font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50">
                    🎁 มอบโปรโมชั่น
                  </button>
                  <button className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-100">
                    ✉️ ส่งอีเมล
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminBookingHistory;

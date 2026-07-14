import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import ApprovalFormModal from './modals/ApprovalFormModal';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const WaitingApproval = () => {
  const navigate = useNavigate();
  const [allPendingPets, setAllPendingPets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [selectedPet, setSelectedPet] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [showApprovalForm, setShowApprovalForm] = useState(false);
  const [petToApprove, setPetToApprove] = useState(null);
  const [petToReject, setPetToReject] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectLoading, setRejectLoading] = useState(false);

  // Fetch all pending pets on mount and when filterType changes
  useEffect(() => {
    fetchPendingPets();
  }, [filterType]);

  const fetchPendingPets = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const baseURL = API_BASE_URL;

      let queryParams = 'status=pending';
      if (filterType !== 'all') queryParams += `&type=${filterType}`;

      const response = await axios.get(
        `${baseURL}/api/pets?${queryParams}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setAllPendingPets(response.data.data.pets || []);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching pending pets:', error);
      setLoading(false);
    }
  };

  // Filter pets based on search input (client-side)
  const filteredPets = allPendingPets.filter((pet) => {
    const searchLower = searchInput.toLowerCase();
    const petName = pet.name?.toLowerCase() || '';
    const ownerName = (pet.owner?.displayName || pet.owner?.username || '').toLowerCase();
    
    return petName.includes(searchLower) || ownerName.includes(searchLower);
  });

  const handleApproveClick = (pet) => {
    setPetToApprove(pet);
    setShowApprovalForm(true);
  };

  const closeApprovalForm = () => {
    setShowApprovalForm(false);
    setPetToApprove(null);
  };

  const handleApprovalSuccess = () => {
    fetchPendingPets();
  };

const handleApprove = (pet) => {
  setPetToApprove(pet);
  setShowApprovalForm(true);
  setShowModal(false); // ปิด modal รายละเอียด
};

  const openRejectionModal = (petId) => {
    setPetToReject(petId);
    setRejectionReason('');
    setShowRejectionModal(true);
  };

  const closeRejectionModal = () => {
    setShowRejectionModal(false);
    setPetToReject(null);
    setRejectionReason('');
    setRejectLoading(false);
  };

  const handleReject = async (e) => {
    e.preventDefault();
    
    if (!rejectionReason.trim()) {
      alert('กรุณากรอกเหตุผลในการปฏิเสธ');
      return;
    }

    try {
      setRejectLoading(true);
      const token = localStorage.getItem('token');
      const baseURL = API_BASE_URL;

      const response = await axios.put(
        `${baseURL}/api/pets/${petToReject}/reject`,
        { reason: rejectionReason.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        alert('ปฏิเสธคำขอแล้ว ❌');
        fetchPendingPets();
        setShowModal(false);
        closeRejectionModal();
      }
    } catch (error) {
      console.error('Error rejecting pet:', error);
      alert('เกิดข้อผิดพลาดในการปฏิเสธ');
    } finally {
      setRejectLoading(false);
    }
  };

  const openDetailModal = (pet) => {
    setSelectedPet(pet);
    setShowModal(true);
  };

  const closeModal = () => {
    setSelectedPet(null);
    setShowModal(false);
  };

  const calculateAge = (birthYear) => {
    return new Date().getFullYear() - birthYear;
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
          <h2 className="text-2xl font-bold text-gray-800">⏳ รออนุมัติการเพิ่มสัตว์เลี้ยง</h2>
          <p className="text-gray-600 mt-1">ตรวจสอบและอนุมัติคำขอเพิ่มสัตว์เลี้ยงใหม่</p>
        </div>
        {/* <button
          onClick={() => navigate('/admin')}
          className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
        >
          ← กลับ Dashboard
        </button> */}
      </div> 

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ประเภทสัตว์</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">ทั้งหมด</option>
              <option value="dog">🐕 สุนัข</option>
              <option value="cat">🐈 แมว</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">ค้นหา</label>
            <input
              type="text"
              placeholder="ค้นหาชื่อสัตว์เลี้ยง, ชื่อเจ้าของ..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded-lg">
          <p className="text-sm text-gray-600">รออนุมัติทั้งหมด</p>
          <p className="text-3xl font-bold text-yellow-600">{allPendingPets.length}</p>
        </div>
        <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-lg">
          <p className="text-sm text-gray-600">สุนัข</p>
          <p className="text-3xl font-bold text-blue-600">
            {allPendingPets.filter(p => p.type === 'dog').length}
          </p>
        </div>
        <div className="bg-orange-50 border-l-4 border-orange-500 p-4 rounded-lg">
          <p className="text-sm text-gray-600">แมว</p>
          <p className="text-3xl font-bold text-orange-600">
            {allPendingPets.filter(p => p.type === 'cat').length}
          </p>
        </div>
      </div>

      {/* Pending Pets List */}
      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  รูปภาพ
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ชื่อสัตว์เลี้ยง
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ประเภท
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  พันธุ์
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  อายุ
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  เจ้าของ
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  วันที่ส่งคำขอ
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  สถานะ
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  การจัดการ
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredPets.length === 0 ? (
                <tr>
                  <td colSpan="9" className="px-6 py-8 text-center text-gray-500">
                    <div className="flex flex-col items-center">
                      <span className="text-5xl mb-3">🎉</span>
                      <p className="text-lg font-medium">
                        {searchInput ? 'ไม่พบผลการค้นหา' : 'ไม่มีคำขอรอตรวจสอบ'}
                      </p>
                      <p className="text-sm text-gray-400 mt-1">คำขอทั้งหมดได้รับการตรวจสอบแล้ว</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredPets.map((pet) => (
                  <tr key={pet._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      {pet.petImage ? (
                        <img
                          src={pet.petImage}
                          alt={pet.name}
                          className="w-16 h-16 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="w-16 h-16 bg-gray-200 rounded-lg flex items-center justify-center text-2xl">
                          {pet.type === 'dog' ? '🐕' : '🐈'}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">
                      {pet.name}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {pet.type === 'dog' ? '🐕 สุนัข' : '🐈 แมว'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {pet.species || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {calculateAge(pet.birthYear)} ปี
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {pet.owner?.displayName || pet.owner?.username || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(pet.createdAt).toLocaleDateString('th-TH', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {pet.resubmissionCount > 0 ? (
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-orange-100 text-orange-800">
                          🔄 ส่งใหม่ ({pet.resubmissionCount})
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                          ✨ ครั้งแรก
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => openDetailModal(pet)}
                          className="text-blue-600 hover:text-blue-700 font-medium"
                        >
                          ดูรายละเอียด
                        </button>
                        <button
                          onClick={() => handleApproveClick(pet)}
                          className="text-green-600 hover:text-green-700 font-medium"
                        >
                          ✓ อนุมัติ
                        </button>
                        <button
                          onClick={() => openRejectionModal(pet._id)}
                          className="text-red-600 hover:text-red-700 font-medium"
                        >
                          ✕ ปฏิเสธ
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {showModal && selectedPet && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-purple-600 to-blue-600 text-white p-6 rounded-t-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-bold">รายละเอียดสัตว์เลี้ยง</h3>
                <button
                  onClick={closeModal}
                  className="text-white hover:bg-white hover:bg-opacity-20 rounded-full p-2 transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Pet Image */}
              {selectedPet.petImage && (
                <div className="flex justify-center">
                  <img
                    src={selectedPet.petImage}
                    alt={selectedPet.name}
                    className="w-64 h-64 object-cover rounded-xl shadow-lg"
                  />
                </div>
              )}

              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                <InfoCard label="ชื่อ" value={selectedPet.name} />
                <InfoCard label="ประเภท" value={selectedPet.type === 'dog' ? '🐕 สุนัข' : '🐈 แมว'} />
                <InfoCard label="พันธุ์" value={selectedPet.species || '-'} />
                <InfoCard label="อายุ" value={`${calculateAge(selectedPet.birthYear)} ปี`} />
                <InfoCard label="น้ำหนัก" value={`${selectedPet.weight} กก.`} />
                <InfoCard label="สี" value={selectedPet.color || '-'} />
                <InfoCard 
                  label="เพศ" 
                  value={selectedPet.gender === 'male' ? 'ผู้' : selectedPet.gender === 'female' ? 'เมีย' : 'ไม่ระบุ'} 
                />
                <InfoCard 
                  label="เจ้าของ" 
                  value={selectedPet.owner?.displayName || selectedPet.owner?.username || '-'} 
                />
              </div>

              {/* Resubmission Status */}
              {selectedPet.resubmissionCount > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-800 mb-3">🔄 ประวัติการส่งใหม่</h4>
                  <p className="text-sm text-gray-700 mb-3">
                    <strong>จำนวนการส่งใหม่:</strong> {selectedPet.resubmissionCount} ครั้ง
                  </p>
                  {selectedPet.lastResubmittedAt && (
                    <p className="text-sm text-gray-700">
                      <strong>ส่งใหม่ล่าสุด:</strong> {new Date(selectedPet.lastResubmittedAt).toLocaleDateString('th-TH', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  )}
                </div>
              )}

              {/* Rejection History */}
              {selectedPet.rejectionHistory?.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-800 mb-3">📋 ประวัติการปฏิเสธ</h4>
                  <div className="space-y-3">
                    {selectedPet.rejectionHistory.map((rejection, index) => (
                      <div key={index} className="bg-white border border-red-100 rounded-lg p-3">
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-sm font-semibold text-red-700">
                            ครั้งที่ {index + 1} - {new Date(rejection.rejectedAt).toLocaleDateString('th-TH', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                          {rejection.resubmittedAt && (
                            <span className="text-xs bg-orange-100 text-orange-800 px-2 py-1 rounded">
                              ✓ ส่งใหม่ {new Date(rejection.resubmittedAt).toLocaleDateString('th-TH', {
                                month: 'short',
                                day: 'numeric'
                              })}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-700 mb-2">
                          <strong>เหตุผล:</strong> {rejection.rejectionReason}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Health Info */}
              {(selectedPet.allergies?.length > 0 || selectedPet.healthNotes || selectedPet.specialNeeds) && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-800 mb-3">🏥 ข้อมูลสุขภาพ</h4>
                  {selectedPet.allergies?.length > 0 && (
                    <p className="text-sm text-gray-700 mb-2">
                      <strong>อาหารที่แพ้:</strong> {selectedPet.allergies.join(', ')}
                    </p>
                  )}
                  {selectedPet.healthNotes && (
                    <p className="text-sm text-gray-700 mb-2">
                      <strong>หมายเหตุ:</strong> {selectedPet.healthNotes}
                    </p>
                  )}
                  {selectedPet.specialNeeds && (
                    <p className="text-sm text-gray-700">
                      <strong>ความต้องการพิเศษ:</strong> {selectedPet.specialNeeds}
                    </p>
                  )}
                </div>
              )}

              {/* Vaccine Documents */}
              {selectedPet.vaccineImages && selectedPet.vaccineImages.length > 0 && (
                <div>
                  <h4 className="font-semibold text-gray-800 mb-3">
                    📄 เอกสารวัคซีน ({selectedPet.vaccineImages.length} รายการ)
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    {selectedPet.vaccineImages.map((doc, index) => (
                      <div 
                        key={index} 
                        className="relative group cursor-pointer"
                        onClick={() => {
                          // Create a new window and write the image to it
                          const newWindow = window.open('', '_blank');
                          if (newWindow) {
                            newWindow.document.write(`
                              <!DOCTYPE html>
                              <html>
                                <head>
                                  <title>เอกสารวัคซีน ${index + 1}</title>
                                  <style>
                                    body {
                                      margin: 0;
                                      padding: 0;
                                      display: flex;
                                      justify-content: center;
                                      align-items: center;
                                      min-height: 100vh;
                                      background: #000;
                                    }
                                    img {
                                      max-width: 100%;
                                      max-height: 100vh;
                                      object-fit: contain;
                                    }
                                  </style>
                                </head>
                                <body>
                                  <img src="${doc}" alt="เอกสารวัคซีน ${index + 1}" />
                                </body>
                              </html>
                            `);
                            newWindow.document.close();
                          }
                        }}
                      >
                        {doc.endsWith('.pdf') ? (
                          <div className="w-full h-48 bg-gray-50 rounded-lg border border-gray-200 flex items-center justify-center">
                            <div className="text-center">
                              <span className="text-3xl mb-2 block">📄</span>
                              <span className="text-sm text-gray-600">เอกสาร PDF {index + 1}</span>
                            </div>
                          </div>
                        ) : (
                          <img
                            src={doc}
                            alt={`เอกสารวัคซีน ${index + 1}`}
                            className="w-full h-48 object-cover rounded-lg border border-gray-200"
                          />
                        )}
                        <div
                          className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 rounded-lg"
                        >
                          <span className="bg-white text-gray-800 px-4 py-2 rounded-full text-sm font-medium">
                            คลิกเพื่อดูขนาดเต็ม
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex space-x-4">
                <button
                   onClick={() => handleApprove(selectedPet)}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-semibold transition-colors"
                >
                  ✓ อนุมัติสัตว์เลี้ยงตัวนี้
                </button>
                <button
                  onClick={() => openRejectionModal(selectedPet._id)}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-semibold transition-colors"
                >
                  ✕ ปฏิเสธคำขอ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rejection Reason Modal */}
      {showRejectionModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full shadow-xl">
            <div className="bg-gradient-to-r from-red-600 to-red-700 text-white p-6 rounded-t-xl">
              <h3 className="text-2xl font-bold">ปฏิเสธคำขอ</h3>
              <p className="text-red-100 text-sm mt-1">กรุณาระบุเหตุผลในการปฏิเสธคำขอเพิ่มสัตว์เลี้ยง</p>
            </div>

            <form onSubmit={handleReject} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  เหตุผลในการปฏิเสธ <span className="text-red-600">*</span>
                </label>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="เช่น ข้อมูลไม่ครบถ้วน, เอกสารวัคซีนหมดอายุ..."
                  rows="5"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
                  required
                />
                <p className="text-xs text-gray-500 mt-2">
                  {rejectionReason.length}/500 ตัวอักษร
                </p>
              </div>

              <div className="flex space-x-3">
                <button
                  type="button"
                  onClick={closeRejectionModal}
                  disabled={rejectLoading}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors disabled:opacity-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={rejectLoading || !rejectionReason.trim()}
                  className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {rejectLoading ? (
                    <>
                      <span className="inline-block animate-spin mr-2">⌛</span>
                      กำลังบันทึก...
                    </>
                  ) : (
                    '✕ ยืนยันการปฏิเสธ'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approval Form Modal */}
      {showApprovalForm && petToApprove && (
        <ApprovalFormModal
          pet={petToApprove}
          onClose={closeApprovalForm}
          onSuccess={handleApprovalSuccess}
        />
      )}
    </div>
  );
};

// Info Card Component
const InfoCard = ({ label, value }) => (
  <div className="bg-gray-50 rounded-lg p-3">
    <p className="text-xs text-gray-600 mb-1">{label}</p>
    <p className="font-semibold text-gray-900">{value}</p>
  </div>
);

export default WaitingApproval;
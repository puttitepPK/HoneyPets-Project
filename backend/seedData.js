/**
 * ===================================================================
 * COMPREHENSIVE SEED DATA SCRIPT FOR PET HOTEL MANAGEMENT SYSTEM
 * ===================================================================
 * 
 * This script creates complete and realistic test data including:
 * 
 * ✅ Users (admin, staff, customers)
 * ✅ Vaccine Types (7 types for dogs and cats)
 * ✅ Services (boarding, grooming, vaccine, addon)
 * ✅ Pet Zones (Cat Zone, Small Dog Zone, Large Dog Zone)
 * ✅ Pets (approved, pending, rejected with various vaccine statuses)
 * ✅ Bookings (all statuses including expired bookings)
 * ✅ Payments (completed, pending, refunded)
 * ✅ Reviews (with responses)
 * ✅ Notifications (all types)
 * 
 * NEW FEATURES TESTED:
 * - Pet approval system with resubmission tracking
 * - Zone-based booking management
 * - Deposit handling (held, used, refunded)
 * - Auto-expire bookings
 * - Multiple vaccine images
 * - Want vaccinate at shop preference
 * - Admin vaccine confirmation tracking
 * 
 * Usage: node seedData.js
 * ===================================================================
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// ==================== IMPORT MODELS ====================
const User = require('./models/User');
const VaccineType = require('./models/VaccineType');
const Service = require('./models/Service');
const Pet = require('./models/Pet');
const Booking = require('./models/Booking');
const Payment = require('./models/Payment');
const Review = require('./models/Review');
const Notification = require('./models/Notification');
const PetZone = require('./models/PetZone');

// ==================== CONFIGURATION ====================
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/pet-hotel-db';

// ==================== UTILITY FUNCTIONS ====================
const randomDate = (start, end) => {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
};

const randomElement = (array) => {
  return array[Math.floor(Math.random() * array.length)];
};

const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const subtractDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() - days);
  return result;
};

// Sample base64 image placeholder
const SAMPLE_IMAGE_BASE64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// ==================== SEED DATABASE FUNCTION ====================
async function seedDatabase() {
  try {
    // Connect to MongoDB
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB successfully!\n');

    // Clear existing data
    console.log('🗑️  Clearing existing data...');
    await User.deleteMany({});
    await VaccineType.deleteMany({});
    await Service.deleteMany({});
    await Pet.deleteMany({});
    await Booking.deleteMany({});
    await Payment.deleteMany({});
    await Review.deleteMany({});
    await Notification.deleteMany({});
    await PetZone.deleteMany({});
    console.log('✅ All collections cleared\n');

    // ==================== 1. CREATE USERS ====================
    console.log('👥 Creating users...');
    
    const hashedPassword = await bcrypt.hash('admin123', 10);
    const hashedStaffPassword = await bcrypt.hash('staff123', 10);
    const hashedUserPassword = await bcrypt.hash('user123', 10);
    
    const usersData = [
      // Admin
      {
        username: 'admin',
        password: hashedPassword,
        displayName: 'System Administrator',
        email: 'admin@pethotel.com',
        firstName: 'Admin',
        lastName: 'System',
        phone: '0812345678',
        role: 'admin',
        isActive: true,
        isVerified: true,
        staffInfo: {
          employeeId: 'EMP001',
          position: 'System Administrator',
          department: 'Management',
          hireDate: new Date('2023-01-01'),
          isActive: true
        }
      },
      // Staff Members
      {
        username: 'staff01',
        password: hashedStaffPassword,
        displayName: 'Somchai Jaidee',
        email: 'staff01@pethotel.com',
        firstName: 'Somchai',
        lastName: 'Jaidee',
        phone: '0823456789',
        role: 'staff',
        isActive: true,
        isVerified: true,
        staffInfo: {
          employeeId: 'EMP002',
          position: 'Pet Care Specialist',
          department: 'Operations',
          hireDate: new Date('2023-06-15'),
          isActive: true
        }
      },
      {
        username: 'staff02',
        password: hashedStaffPassword,
        displayName: 'Nattaya Sriwong',
        email: 'staff02@pethotel.com',
        firstName: 'Nattaya',
        lastName: 'Sriwong',
        phone: '0834567890',
        role: 'staff',
        isActive: true,
        isVerified: true,
        staffInfo: {
          employeeId: 'EMP003',
          position: 'Grooming Specialist',
          department: 'Operations',
          hireDate: new Date('2023-08-01'),
          isActive: true
        }
      },
      // Customers
      {
        username: 'ibeerpro2',
        password: hashedUserPassword,
        displayName: 'Sirawit Pongnakintr',
        email: 'ibeerpro2@gmail.com',
        firstName: 'Sirawit',
        lastName: 'Pongnakintr',
        phone: '0845678901',
        role: 'user',
        isActive: true,
        isVerified: true,
        address: {
          street: '123 Sukhumvit Road',
          city: 'Bangkok',
          province: 'Bangkok',
          postalCode: '10110',
          country: 'Thailand'
        }
      },
      {
        username: 'ib55',
        password: hashedUserPassword,
        displayName: 'Pattarapol Sukhum',
        email: 'ib55@gmail.com',
        firstName: 'Pattarapol',
        lastName: 'Sukhum',
        phone: '0856789012',
        role: 'user',
        isActive: true,
        isVerified: true,
        address: {
          street: '456 Rama IV Road',
          city: 'Bangkok',
          province: 'Bangkok',
          postalCode: '10120',
          country: 'Thailand'
        }
      },
      {
        username: 'john_doe',
        password: hashedUserPassword,
        displayName: 'John Doe',
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '0867890123',
        role: 'user',
        isActive: true,
        isVerified: true
      },
      {
        username: 'jane_smith',
        password: hashedUserPassword,
        displayName: 'Jane Smith',
        email: 'jane.smith@example.com',
        firstName: 'Jane',
        lastName: 'Smith',
        phone: '0878901234',
        role: 'user',
        isActive: true,
        isVerified: true
      },
      {
        username: 'mike_wilson',
        password: hashedUserPassword,
        displayName: 'Mike Wilson',
        email: 'mike.wilson@example.com',
        firstName: 'Mike',
        lastName: 'Wilson',
        phone: '0889012345',
        role: 'user',
        isActive: true,
        isVerified: true
      }
    ];
    
    const users = await User.insertMany(usersData);
    const admin = users.find(u => u.role === 'admin');
    const staff = users.filter(u => u.role === 'staff');
    const customers = users.filter(u => u.role === 'user');
    
    console.log(`✅ Created ${users.length} users`);
    console.log(`   - Admin: 1`);
    console.log(`   - Staff: ${staff.length}`);
    console.log(`   - Customers: ${customers.length}\n`);

    // ==================== 2. CREATE VACCINE TYPES ====================
    console.log('💉 Creating vaccine types...');
    
    const vaccineTypesData = [
      { name: 'Rabies (VA)', description: 'Rabies vaccination - Required for all pets', species: 'all', isActive: true },
      { name: 'DHPP/DHPPV (VB)', description: 'Distemper, Hepatitis, Parvovirus, Parainfluenza', species: 'dog', isActive: true },
      { name: 'Bordetella (VC)', description: 'Kennel cough vaccination', species: 'dog', isActive: true },
      { name: 'Leptospirosis (VD)', description: 'Bacterial disease vaccination', species: 'dog', isActive: true },
      { name: 'FVRCP (VE)', description: 'Feline Viral Rhinotracheitis, Calicivirus, Panleukopenia', species: 'cat', isActive: true },
      { name: 'FeLV (VF)', description: 'Feline Leukemia Virus', species: 'cat', isActive: true },
      { name: 'FIV (VG)', description: 'Feline Immunodeficiency Virus', species: 'cat', isActive: true }
    ];
    
    const vaccineTypes = await VaccineType.insertMany(vaccineTypesData);
    console.log(`✅ Created ${vaccineTypes.length} vaccine types\n`);

    // ==================== 3. CREATE SERVICES ====================
    console.log('🏢 Creating services...');
    
    const servicesData = [
      // Boarding Services
      {
        name: 'ฝากสุนัข - รายวัน',
        description: 'บริการฝากสุนัขรายวัน รวมอาหาร 2 มื้อ น้ำดื่ม และห้องพักส่วนตัว',
        category: 'boarding',
        pricing: {
          cat: { daily: 0, weekly: 0, monthly: 0 },
          dog: { daily: 350, weekly: 2100, monthly: 7500 }
        },
        isActive: true
      },
      {
        name: 'ฝากแมว - รายวัน',
        description: 'บริการฝากแมวรายวัน รวมอาหาร 2 มื้อ น้ำดื่ม และห้องพักส่วนตัว',
        category: 'boarding',
        pricing: {
          cat: { daily: 300, weekly: 1800, monthly: 6500 },
          dog: { daily: 0, weekly: 0, monthly: 0 }
        },
        isActive: true
      },
      // Grooming Services
      {
        name: 'อาบน้ำ-ตัดขน สุนัขขนาดเล็ก',
        description: 'บริการอาบน้ำและตัดขนสำหรับสุนัขน้ำหนักไม่เกิน 10 kg',
        category: 'grooming',
        price: 350,
        isActive: true
      },
      {
        name: 'อาบน้ำ-ตัดขน สุนัขขนาดกลาง',
        description: 'บริการอาบน้ำและตัดขนสำหรับสุนัขน้ำหนัก 10-25 kg',
        category: 'grooming',
        price: 500,
        isActive: true
      },
      {
        name: 'อาบน้ำ-ตัดขน สุนัขขนาดใหญ่',
        description: 'บริการอาบน้ำและตัดขนสำหรับสุนัขน้ำหนักมากกว่า 25 kg',
        category: 'grooming',
        price: 700,
        isActive: true
      },
      {
        name: 'อาบน้ำ-ตัดขน แมว',
        description: 'บริการอาบน้ำและตัดขนสำหรับแมว',
        category: 'grooming',
        price: 400,
        isActive: true
      },
      // Vaccine Services
      {
        name: 'วัคซีนป้องกันโรคพิษสุนัขบ้า',
        description: 'บริการฉีดวัคซีนป้องกันโรคพิษสุนัขบ้า',
        category: 'vaccine',
        price: 300,
        isActive: true
      },
      {
        name: 'วัคซีนรวม 7 โรค (สุนัข)',
        description: 'บริการฉีดวัคซีนป้องกันโรค 7 โรคสำหรับสุนัข',
        category: 'vaccine',
        price: 500,
        isActive: true
      },
      {
        name: 'วัคซีนรวม 3 โรค (แมว)',
        description: 'บริการฉีดวัคซีนป้องกันโรค 3 โรคสำหรับแมว',
        category: 'vaccine',
        price: 450,
        isActive: true
      },
      // Addon Services - Grooming
      {
        name: 'อาบน้ำ',
        description: 'บริการอาบน้ำสัตว์เลี้ยงด้วยผลิตภัณฑ์เกรดพรีเมี่ยม',
        category: 'addon',
        pricing: {
          dog: { daily: 200, weekly: 0, monthly: 0 },
          cat: { daily: 150, weekly: 0, monthly: 0 }
        },
        isActive: true
      },
      {
        name: 'ตัดขน',
        description: 'บริการตัดขนและเลเยอร์สำหรับสัตว์เลี้ยง',
        category: 'addon',
        pricing: {
          dog: { daily: 300, weekly: 0, monthly: 0 },
          cat: { daily: 250, weekly: 0, monthly: 0 }
        },
        isActive: true
      },
      {
        name: 'ตัดเล็บ',
        description: 'บริการตัดเล็บและดูแลอื่น ๆ',
        category: 'addon',
        pricing: {
          dog: { daily: 100, weekly: 0, monthly: 0 },
          cat: { daily: 80, weekly: 0, monthly: 0 }
        },
        isActive: true
      },
      {
        name: 'ทำความสะอาดหู',
        description: 'บริการทำความสะอาดและดูแลสุขภาพหูสัตว์เลี้ยง',
        category: 'addon',
        pricing: {
          dog: { daily: 120, weekly: 0, monthly: 0 },
          cat: { daily: 100, weekly: 0, monthly: 0 }
        },
        isActive: true
      },
      // Addon Services - Activities & Extras
      {
        name: 'พาเดินเล่น 30 นาที',
        description: 'บริการพาสัตว์เลี้ยงเดินเล่นและออกกำลังกายนอกบริเวณ',
        category: 'addon',
        pricing: {
          dog: { daily: 150, weekly: 0, monthly: 0 },
          cat: { daily: 100, weekly: 0, monthly: 0 }
        },
        isActive: true
      },
      {
        name: 'อาหารพิเศษ',
        description: 'บริการให้อาหารพิเศษตามความต้องการของเจ้าของ (รายวัน)',
        category: 'addon',
        pricing: {
          dog: { daily: 80, weekly: 0, monthly: 0 },
          cat: { daily: 60, weekly: 0, monthly: 0 }
        },
        isActive: true
      },
      {
        name: 'ถ่ายรูป + วิดีโอรายวัน',
        description: 'บริการถ่ายรูปและวิดีโอส่งให้เจ้าของทุกวัน',
        category: 'addon',
        pricing: {
          dog: { daily: 100, weekly: 0, monthly: 0 },
          cat: { daily: 100, weekly: 0, monthly: 0 }
        },
        isActive: true
      },
      {
        name: 'แพทย์สัตว์โรคออนไซต์',
        description: 'บริการให้คำปรึกษาและตรวจสุขภาพจากแพทย์สัตว์โรค',
        category: 'addon',
        pricing: {
          dog: { daily: 500, weekly: 0, monthly: 0 },
          cat: { daily: 500, weekly: 0, monthly: 0 }
        },
        isActive: true
      }
    ];
    
    const services = await Service.insertMany(servicesData);
    console.log(`✅ Created ${services.length} services`);
    console.log(`   - Boarding: ${services.filter(s => s.category === 'boarding').length}`);
    console.log(`   - Grooming: ${services.filter(s => s.category === 'grooming').length}`);
    console.log(`   - Vaccine: ${services.filter(s => s.category === 'vaccine').length}`);
    console.log(`   - Addon: ${services.filter(s => s.category === 'addon').length}\n`);

    // ==================== 4. CREATE PET ZONES ====================
    console.log('🏠 Creating pet zones...');
    
    const zonesData = [
      {
        zoneName: 'Cat Zone',
        capacity: 15,
        occupied: 0,
        description: 'Cozy and quiet zone designed specifically for cats',
        amenities: ['AC', 'Scratching Posts', 'Cat Trees', 'Quiet Environment', 'CCTV'],
        maxPetWeight: 10,
        minPetWeight: 0,
        dailyRate: 300,
        weeklyRate: 1800,
        monthlyRate: 6500,
        petTypes: ['cat'],
        vaccinationRequired: true,
        isActive: true,
        maintenanceMode: false,
        createdBy: admin._id
      },
      {
        zoneName: 'Small Dog Zone',
        capacity: 20,
        occupied: 0,
        description: 'Comfortable zone for small dogs (0-15 kg)',
        amenities: ['AC', 'Play Area', 'Heating', 'CCTV', 'Indoor/Outdoor Access'],
        maxPetWeight: 15,
        minPetWeight: 0,
        dailyRate: 350,
        weeklyRate: 2100,
        monthlyRate: 7500,
        petTypes: ['dog'],
        vaccinationRequired: true,
        isActive: true,
        maintenanceMode: false,
        createdBy: admin._id
      },
      {
        zoneName: 'Large Dog Zone',
        capacity: 12,
        occupied: 0,
        description: 'Spacious zone for large dogs (15+ kg)',
        amenities: ['AC', 'Large Play Area', 'Swimming Pool', 'CCTV', 'Outdoor Space'],
        maxPetWeight: 60,
        minPetWeight: 15,
        dailyRate: 450,
        weeklyRate: 2700,
        monthlyRate: 9500,
        petTypes: ['dog'],
        vaccinationRequired: true,
        isActive: true,
        maintenanceMode: false,
        createdBy: admin._id
      }
    ];
    
    const zones = await PetZone.insertMany(zonesData);
    console.log(`✅ Created ${zones.length} pet zones`);
    zones.forEach(zone => {
      console.log(`   - ${zone.zoneName}: Capacity ${zone.capacity} slots`);
    });
    console.log();

    // ==================== 5. CREATE PETS ====================
    console.log('🐾 Creating pets...');
    
    const petsData = [
      // ========== APPROVED PETS WITH FULL VACCINES ==========
      {
        owner: customers[0]._id,
        name: 'Lucky',
        birthYear: 2020,
        type: 'dog',
        species: 'Golden Retriever',
        weight: 28,
        color: 'Golden',
        gender: 'male',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id, // Rabies
            vaccineName: 'Rabies (VA)',
            administered: true,
            administeredDate: new Date('2025-03-15'),
            pending: false
          },
          {
            vaccineType: vaccineTypes[1]._id, // DHPP
            vaccineName: 'DHPP/DHPPV (VB)',
            administered: true,
            administeredDate: new Date('2025-03-15'),
            pending: false
          },
          {
            vaccineType: vaccineTypes[2]._id, // Bordetella
            vaccineName: 'Bordetella (VC)',
            administered: true,
            administeredDate: new Date('2025-04-10'),
            pending: false
          }
        ],
        vaccineDocument: SAMPLE_IMAGE_BASE64,
        vaccineImages: [SAMPLE_IMAGE_BASE64, SAMPLE_IMAGE_BASE64],
        wantVaccinateAtShop: false,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'approved',
        approvedAt: new Date('2025-09-20T10:00:00'),
        approvedBy: admin._id,
        zone: zones[2]._id, // Large Dog Zone
        adminVaccineInfo: {
          status: 'OK',
          date: '2025-03-15',
          types: { VA: true, VB: true, VC: true, VD: false, VE: false, VF: false, VG: false },
          confirmedVaccines: { VA: true, VB: true, VC: true, VD: false, VE: false, VF: false, VG: false },
          filledBy: admin._id,
          filledAt: new Date('2025-09-20T10:00:00')
        },
        healthNotes: 'Healthy and energetic',
        isActive: true
      },
      {
        owner: customers[0]._id,
        name: 'Bella',
        birthYear: 2021,
        type: 'cat',
        species: 'Persian',
        weight: 4.5,
        color: 'White',
        gender: 'female',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id, // Rabies
            vaccineName: 'Rabies (VA)',
            administered: true,
            administeredDate: new Date('2025-05-10'),
            pending: false
          },
          {
            vaccineType: vaccineTypes[4]._id, // FVRCP
            vaccineName: 'FVRCP (VE)',
            administered: true,
            administeredDate: new Date('2025-05-10'),
            pending: false
          }
        ],
        vaccineDocument: SAMPLE_IMAGE_BASE64,
        vaccineImages: [SAMPLE_IMAGE_BASE64],
        wantVaccinateAtShop: false,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'approved',
        approvedAt: new Date('2025-09-15T14:30:00'),
        approvedBy: staff[0]._id,
        zone: zones[0]._id, // Cat Zone
        adminVaccineInfo: {
          status: 'OK',
          date: '2025-05-10',
          types: { VA: true, VB: false, VC: false, VD: false, VE: true, VF: false, VG: false },
          confirmedVaccines: { VA: true, VB: false, VC: false, VD: false, VE: true, VF: false, VG: false },
          filledBy: staff[0]._id,
          filledAt: new Date('2025-09-15T14:30:00')
        },
        healthNotes: 'Needs special grooming care',
        isActive: true
      },
      {
        owner: customers[1]._id,
        name: 'Max',
        birthYear: 2019,
        type: 'dog',
        species: 'Beagle',
        weight: 12,
        color: 'Tricolor',
        gender: 'male',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id,
            vaccineName: 'Rabies (VA)',
            administered: true,
            administeredDate: new Date('2025-04-01'),
            pending: false
          },
          {
            vaccineType: vaccineTypes[1]._id,
            vaccineName: 'DHPP/DHPPV (VB)',
            administered: true,
            administeredDate: new Date('2025-04-01'),
            pending: false
          }
        ],
        vaccineDocument: SAMPLE_IMAGE_BASE64,
        wantVaccinateAtShop: false,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'approved',
        approvedAt: new Date('2025-09-18T09:00:00'),
        approvedBy: admin._id,
        zone: zones[1]._id, // Small Dog Zone
        adminVaccineInfo: {
          status: 'OK',
          date: '2025-04-01',
          types: { VA: true, VB: true, VC: false, VD: false, VE: false, VF: false, VG: false },
          confirmedVaccines: { VA: true, VB: true, VC: false, VD: false, VE: false, VF: false, VG: false },
          filledBy: admin._id,
          filledAt: new Date('2025-09-18T09:00:00')
        },
        isActive: true
      },
      {
        owner: customers[2]._id,
        name: 'Luna',
        birthYear: 2022,
        type: 'cat',
        species: 'Siamese',
        weight: 3.8,
        color: 'Seal Point',
        gender: 'female',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id,
            vaccineName: 'Rabies (VA)',
            administered: true,
            administeredDate: new Date('2025-06-20'),
            pending: false
          },
          {
            vaccineType: vaccineTypes[4]._id,
            vaccineName: 'FVRCP (VE)',
            administered: true,
            administeredDate: new Date('2025-06-20'),
            pending: false
          },
          {
            vaccineType: vaccineTypes[5]._id,
            vaccineName: 'FeLV (VF)',
            administered: true,
            administeredDate: new Date('2025-07-10'),
            pending: false
          }
        ],
        vaccineDocument: SAMPLE_IMAGE_BASE64,
        vaccineImages: [SAMPLE_IMAGE_BASE64, SAMPLE_IMAGE_BASE64, SAMPLE_IMAGE_BASE64],
        wantVaccinateAtShop: false,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'approved',
        approvedAt: new Date('2025-09-25T11:20:00'),
        approvedBy: staff[1]._id,
        zone: zones[0]._id, // Cat Zone
        adminVaccineInfo: {
          status: 'OK',
          date: '2025-07-10',
          types: { VA: true, VB: false, VC: false, VD: false, VE: true, VF: true, VG: false },
          confirmedVaccines: { VA: true, VB: false, VC: false, VD: false, VE: true, VF: true, VG: false },
          filledBy: staff[1]._id,
          filledAt: new Date('2025-09-25T11:20:00')
        },
        isActive: true
      },
      
      // ========== APPROVED WITH VACCINE REQUIRED (will vaccinate at shop) ==========
      {
        owner: customers[3]._id,
        name: 'Rocky',
        birthYear: 2020,
        type: 'dog',
        species: 'Bulldog',
        weight: 22,
        color: 'Brindle',
        gender: 'male',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id,
            vaccineName: 'Rabies (VA)',
            administered: false,
            pending: true,
            scheduledDate: new Date('2025-11-05')
          },
          {
            vaccineType: vaccineTypes[1]._id,
            vaccineName: 'DHPP/DHPPV (VB)',
            administered: false,
            pending: true,
            scheduledDate: new Date('2025-11-05')
          }
        ],
        wantVaccinateAtShop: true,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'approved_with_vaccine_required',
        approvedAt: new Date('2025-10-10T13:00:00'),
        approvedBy: admin._id,
        zone: zones[2]._id, // Large Dog Zone
        adminVaccineInfo: {
          status: 'pending',
          types: { VA: false, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false },
          confirmedVaccines: { VA: false, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false }
        },
        healthNotes: 'Will receive vaccines at check-in',
        isActive: true
      },
      {
        owner: customers[4]._id,
        name: 'Milo',
        birthYear: 2023,
        type: 'cat',
        species: 'Maine Coon',
        weight: 5.2,
        color: 'Brown Tabby',
        gender: 'male',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id,
            vaccineName: 'Rabies (VA)',
            administered: false,
            pending: true,
            scheduledDate: new Date('2025-11-10')
          }
        ],
        wantVaccinateAtShop: true,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'approved_with_vaccine_required',
        approvedAt: new Date('2025-10-15T10:30:00'),
        approvedBy: staff[0]._id,
        zone: zones[0]._id, // Cat Zone
        adminVaccineInfo: {
          status: 'pending',
          types: { VA: false, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false },
          confirmedVaccines: { VA: false, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false }
        },
        healthNotes: 'Young cat, needs first vaccination',
        isActive: true
      },
      
      // ========== PENDING APPROVAL ==========
      {
        owner: customers[1]._id, // Changed from customers[5]
        name: 'Charlie',
        birthYear: 2021,
        type: 'dog',
        species: 'Poodle',
        weight: 8,
        color: 'Apricot',
        gender: 'male',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id,
            vaccineName: 'Rabies (VA)',
            administered: true,
            administeredDate: new Date('2025-07-01'),
            pending: false
          }
        ],
        vaccineDocument: SAMPLE_IMAGE_BASE64,
        wantVaccinateAtShop: false,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'pending',
        healthNotes: 'Friendly and well-behaved',
        isActive: true
      },
      {
        owner: customers[2]._id, // Changed from customers[5]
        name: 'Daisy',
        birthYear: 2022,
        type: 'dog',
        species: 'Labrador Retriever',
        weight: 25,
        color: 'Yellow',
        gender: 'female',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id,
            vaccineName: 'Rabies (VA)',
            administered: true,
            administeredDate: new Date('2025-08-15'),
            pending: false
          },
          {
            vaccineType: vaccineTypes[1]._id,
            vaccineName: 'DHPP/DHPPV (VB)',
            administered: true,
            administeredDate: new Date('2025-08-15'),
            pending: false
          }
        ],
        vaccineDocument: SAMPLE_IMAGE_BASE64,
        vaccineImages: [SAMPLE_IMAGE_BASE64],
        wantVaccinateAtShop: false,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'pending',
        healthNotes: 'Very active and loves to play',
        isActive: true
      },
      
      // ========== REJECTED (with rejection history) ==========
      {
        owner: customers[3]._id, // Changed from customers[6]
        name: 'Bruno',
        birthYear: 2018,
        type: 'dog',
        species: 'German Shepherd',
        weight: 35,
        color: 'Black and Tan',
        gender: 'male',
        vaccines: [],
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'rejected',
        rejectedAt: new Date('2025-10-20T16:00:00'),
        rejectedBy: admin._id,
        rejectionReason: 'No valid vaccination records provided. Please submit up-to-date vaccine documents.',
        resubmissionCount: 1,
        rejectionHistory: [
          {
            rejectedAt: new Date('2025-10-20T16:00:00'),
            rejectedBy: admin._id,
            rejectionReason: 'No valid vaccination records provided. Please submit up-to-date vaccine documents.'
          }
        ],
        healthNotes: 'Needs vaccination before boarding',
        isActive: true
      },
      {
        owner: customers[3]._id, // Changed from customers[6]
        name: 'Whiskers',
        birthYear: 2019,
        type: 'cat',
        species: 'British Shorthair',
        weight: 5.5,
        color: 'Gray',
        gender: 'male',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id,
            vaccineName: 'Rabies (VA)',
            administered: true,
            administeredDate: new Date('2023-01-10'), // Expired
            pending: false
          }
        ],
        vaccineDocument: SAMPLE_IMAGE_BASE64,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'rejected',
        rejectedAt: new Date('2025-10-22T14:30:00'),
        rejectedBy: staff[0]._id,
        rejectionReason: 'Vaccination documents are outdated (expired in 2024). Please update vaccines and resubmit.',
        resubmissionCount: 2,
        rejectionHistory: [
          {
            rejectedAt: new Date('2025-10-15T10:00:00'),
            rejectedBy: staff[1]._id,
            rejectionReason: 'Incomplete vaccine records',
            resubmittedAt: new Date('2025-10-20T12:00:00')
          },
          {
            rejectedAt: new Date('2025-10-22T14:30:00'),
            rejectedBy: staff[0]._id,
            rejectionReason: 'Vaccination documents are outdated (expired in 2024). Please update vaccines and resubmit.'
          }
        ],
        lastResubmittedAt: new Date('2025-10-20T12:00:00'),
        adminVaccineInfo: {
          status: 'expired',
          date: '2023-01-10',
          types: { VA: true, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false },
          confirmedVaccines: { VA: false, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false }
        },
        isActive: true
      },
      
      // ========== ADDITIONAL PETS FOR MORE TEST DATA ==========
      {
        owner: customers[4]._id, // Changed from customers[7]
        name: 'Coco',
        birthYear: 2021,
        type: 'dog',
        species: 'Chihuahua',
        weight: 3.5,
        color: 'Tan',
        gender: 'female',
        vaccines: [
          {
            vaccineType: vaccineTypes[0]._id,
            vaccineName: 'Rabies (VA)',
            administered: true,
            administeredDate: new Date('2025-05-25'),
            pending: false
          }
        ],
        vaccineDocument: SAMPLE_IMAGE_BASE64,
        wantVaccinateAtShop: false,
        petImage: SAMPLE_IMAGE_BASE64,
        status: 'approved',
        approvedAt: new Date('2025-09-28T15:00:00'),
        approvedBy: admin._id,
        zone: zones[1]._id, // Small Dog Zone
        adminVaccineInfo: {
          status: 'OK',
          date: '2025-05-25',
          types: { VA: true, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false },
          confirmedVaccines: { VA: true, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false },
          filledBy: admin._id,
          filledAt: new Date('2025-09-28T15:00:00')
        },
        isActive: true
      }
    ];
    
    const pets = await Pet.insertMany(petsData);
    const approvedPets = pets.filter(p => p.status === 'approved' || p.status === 'approved_with_vaccine_required');
    const pendingPets = pets.filter(p => p.status === 'pending');
    const rejectedPets = pets.filter(p => p.status === 'rejected');
    
    console.log(`✅ Created ${pets.length} pets`);
    console.log(`   - Approved: ${pets.filter(p => p.status === 'approved').length}`);
    console.log(`   - Approved (vaccine required): ${pets.filter(p => p.status === 'approved_with_vaccine_required').length}`);
    console.log(`   - Pending: ${pendingPets.length}`);
    console.log(`   - Rejected: ${rejectedPets.length}\n`);

    // ==================== 6. CREATE BOOKINGS ====================
    console.log('📅 Creating bookings...');
    
    const boardingServiceDog = services.find(s => s.category === 'boarding' && s.pricing.dog.daily > 0);
    const boardingServiceCat = services.find(s => s.category === 'boarding' && s.pricing.cat.daily > 0);
    const groomingServices = services.filter(s => s.category === 'grooming');
    const vaccineServices = services.filter(s => s.category === 'vaccine');
    const addonServices = services.filter(s => s.category === 'addon');
    
    const catZone = zones.find(z => z.zoneName === 'Cat Zone');
    const smallDogZone = zones.find(z => z.zoneName === 'Small Dog Zone');
    const largeDogZone = zones.find(z => z.zoneName === 'Large Dog Zone');
    
    const bookingsData = [];
    
    // ========== CHECKED-OUT BOOKINGS (Past, completed) ==========
    // Booking 1: Lucky (completed with review)
    bookingsData.push({
      customer: customers[0]._id,
      pet: pets[0]._id, // Lucky
      zone: largeDogZone._id,
      checkInDate: new Date('2025-10-01T10:00:00'),
      checkInTime: '10:00',
      checkOutDate: new Date('2025-10-05T11:00:00'),
      checkOutTime: '11:00',
      duration: 4,
      boardingService: boardingServiceDog._id,
      basePrice: boardingServiceDog.pricing.dog.daily * 4,
      additionalServices: [
        {
          service: groomingServices[1]._id,
          price: groomingServices[1].price,
          status: 'completed'
        },
        {
          service: addonServices[1]._id,
          price: addonServices[1].pricing.dog.daily * 4,
          status: 'completed'
        }
      ],
      services: ['Grooming'],
      totalPrice: (boardingServiceDog.pricing.dog.daily * 4) + groomingServices[1].price + (addonServices[1].pricing.dog.daily * 4),
      status: 'checked-out',
      channel: 'online',
      checkInWeight: 28,
      checkOutWeight: 28.5,
      actualCheckInTime: new Date('2025-10-01T10:30:00'),
      actualCheckOutTime: new Date('2025-10-05T11:15:00'),
      dailyActivities: [
        {
          date: new Date('2025-10-01'),
          activities: ['eat', 'play', 'walk'],
          notes: 'First day: Settling in well, ate all food',
          recordedBy: staff[0]._id
        },
        {
          date: new Date('2025-10-02'),
          activities: ['eat', 'play', 'walk', 'bath'],
          notes: 'Very playful and energetic',
          recordedBy: staff[1]._id
        }
      ],
      healthStatus: 'healthy',
      specialRequests: 'Please feed premium dog food only',
      assignedStaff: staff[0]._id,
      depositAmount: 500,
      depositStatus: 'used'
    });
    
    // Booking 2: Bella (completed)
    bookingsData.push({
      customer: customers[0]._id,
      pet: pets[1]._id, // Bella
      zone: catZone._id,
      checkInDate: new Date('2025-09-25T14:00:00'),
      checkInTime: '14:00',
      checkOutDate: new Date('2025-09-29T10:00:00'),
      checkOutTime: '10:00',
      duration: 4,
      boardingService: boardingServiceCat._id,
      basePrice: boardingServiceCat.pricing.cat.daily * 4,
      additionalServices: [
        {
          service: groomingServices[3]._id, // Changed from [5] - Cat grooming
          price: groomingServices[3].price,
          status: 'completed'
        }
      ],
      services: ['Grooming'],
      totalPrice: (boardingServiceCat.pricing.cat.daily * 4) + groomingServices[3].price,
      status: 'checked-out',
      channel: 'online',
      checkInWeight: 4.5,
      checkOutWeight: 4.6,
      actualCheckInTime: new Date('2025-09-25T14:20:00'),
      actualCheckOutTime: new Date('2025-09-29T10:10:00'),
      dailyActivities: [
        {
          date: new Date('2025-09-25'),
          activities: ['eat', 'sleep', 'groom'],
          notes: 'Grooming session completed',
          recordedBy: staff[1]._id
        }
      ],
      healthStatus: 'healthy',
      assignedStaff: staff[1]._id,
      depositAmount: 400,
      depositStatus: 'used'
    });
    
    // ========== CHECKED-IN BOOKINGS (Currently boarding) ==========
    // Booking 3: Max (currently checked-in)
    bookingsData.push({
      customer: customers[1]._id,
      pet: pets[2]._id, // Max
      zone: smallDogZone._id,
      checkInDate: new Date('2025-10-24T09:00:00'),
      checkInTime: '09:00',
      checkOutDate: new Date('2025-10-30T10:00:00'),
      checkOutTime: '10:00',
      duration: 6,
      boardingService: boardingServiceDog._id,
      basePrice: boardingServiceDog.pricing.dog.daily * 6,
      additionalServices: [
        {
          service: addonServices[2]._id,
          price: addonServices[2].pricing.dog.daily * 6,
          status: 'pending'
        }
      ],
      services: [],
      totalPrice: (boardingServiceDog.pricing.dog.daily * 6) + (addonServices[2].pricing.dog.daily * 6),
      status: 'checked-in',
      channel: 'online',
      checkInWeight: 12,
      actualCheckInTime: new Date('2025-10-24T09:15:00'),
      dailyActivities: [
        {
          date: new Date('2025-10-24'),
          activities: ['eat', 'play', 'walk'],
          notes: 'Checked in, adapting well',
          recordedBy: staff[0]._id
        },
        {
          date: new Date('2025-10-25'),
          activities: ['eat', 'play', 'walk', 'sleep'],
          notes: 'Very friendly, loves walks',
          recordedBy: staff[0]._id
        }
      ],
      healthStatus: 'healthy',
      assignedStaff: staff[0]._id,
      depositAmount: 600,
      depositStatus: 'held'
    });
    
    // Booking 4: Luna (currently checked-in)
    bookingsData.push({
      customer: customers[2]._id,
      pet: pets[3]._id, // Luna
      zone: catZone._id,
      checkInDate: new Date('2025-10-23T15:00:00'),
      checkInTime: '15:00',
      checkOutDate: new Date('2025-10-28T11:00:00'),
      checkOutTime: '11:00',
      duration: 5,
      boardingService: boardingServiceCat._id,
      basePrice: boardingServiceCat.pricing.cat.daily * 5,
      additionalServices: [],
      services: [],
      totalPrice: boardingServiceCat.pricing.cat.daily * 5,
      status: 'checked-in',
      channel: 'walk-in',
      checkInWeight: 3.8,
      actualCheckInTime: new Date('2025-10-23T15:10:00'),
      dailyActivities: [
        {
          date: new Date('2025-10-23'),
          activities: ['eat', 'sleep'],
          notes: 'Shy at first, needs time to adjust',
          recordedBy: staff[1]._id
        },
        {
          date: new Date('2025-10-24'),
          activities: ['eat', 'play', 'sleep'],
          notes: 'Starting to play more',
          recordedBy: staff[1]._id
        }
      ],
      healthStatus: 'healthy',
      assignedStaff: staff[1]._id,
      depositAmount: 0,
      depositStatus: 'held'
    });
    
    // ========== CONFIRMED BOOKINGS (Future, upcoming) ==========
    // Booking 5: Rocky (will need vaccination at check-in)
    bookingsData.push({
      customer: customers[3]._id,
      pet: pets[4]._id, // Rocky (approved_with_vaccine_required)
      zone: largeDogZone._id,
      checkInDate: new Date('2025-11-05T10:00:00'),
      checkInTime: '10:00',
      checkOutDate: new Date('2025-11-12T10:00:00'),
      checkOutTime: '10:00',
      duration: 7,
      boardingService: boardingServiceDog._id,
      basePrice: boardingServiceDog.pricing.dog.daily * 7,
      additionalServices: [
        {
          service: vaccineServices[0]._id,
          price: vaccineServices[0].price,
          status: 'pending'
        },
        {
          service: vaccineServices[1]._id,
          price: vaccineServices[1].price,
          status: 'pending'
        }
      ],
      services: ['Vaccination'],
      totalPrice: (boardingServiceDog.pricing.dog.daily * 7) + vaccineServices[0].price + vaccineServices[1].price,
      status: 'confirmed',
      channel: 'online',
      specialRequests: 'Please administer vaccines on check-in day',
      assignedStaff: staff[0]._id,
      depositAmount: 800,
      depositStatus: 'held',
      createdAt: new Date('2025-10-22T11:00:00')
    });
    
    // Booking 6: Milo (future booking)
    bookingsData.push({
      customer: customers[4]._id,
      pet: pets[5]._id, // Milo (approved_with_vaccine_required)
      zone: catZone._id,
      checkInDate: new Date('2025-11-10T14:00:00'),
      checkInTime: '14:00',
      checkOutDate: new Date('2025-11-15T10:00:00'),
      checkOutTime: '10:00',
      duration: 5,
      boardingService: boardingServiceCat._id,
      basePrice: boardingServiceCat.pricing.cat.daily * 5,
      additionalServices: [
        {
          service: vaccineServices[0]._id,
          price: vaccineServices[0].price,
          status: 'pending'
        }
      ],
      services: ['Vaccination'],
      totalPrice: (boardingServiceCat.pricing.cat.daily * 5) + vaccineServices[0].price,
      status: 'confirmed',
      channel: 'online',
      specialRequests: 'First time boarding, needs extra care',
      assignedStaff: staff[1]._id,
      depositAmount: 500,
      depositStatus: 'held',
      createdAt: new Date('2025-10-23T14:30:00')
    });
    
    // ========== PENDING BOOKINGS (Waiting for approval) ==========
    // Booking 7: Coco (pending approval)
    const expirationTime1 = new Date();
    expirationTime1.setHours(expirationTime1.getHours() + 24);
    bookingsData.push({
      customer: customers[4]._id, // Changed from customers[7]
      pet: pets[10]._id, // Coco (Changed from pets[9])
      zone: smallDogZone._id,
      checkInDate: new Date('2025-11-20T10:00:00'),
      checkInTime: '10:00',
      checkOutDate: new Date('2025-11-25T10:00:00'),
      checkOutTime: '10:00',
      duration: 5,
      boardingService: boardingServiceDog._id,
      basePrice: boardingServiceDog.pricing.dog.daily * 5,
      additionalServices: [],
      services: [],
      totalPrice: boardingServiceDog.pricing.dog.daily * 5,
      status: 'pending',
      channel: 'online',
      expiresAt: expirationTime1,
      depositAmount: 0,
      depositStatus: 'held',
      createdAt: new Date('2025-10-25T16:00:00')
    });
    
    // ========== CANCELLED BOOKING ==========
    // Booking 8: Cancelled booking
    bookingsData.push({
      customer: customers[1]._id,
      pet: pets[2]._id, // Max
      zone: smallDogZone._id,
      checkInDate: new Date('2025-11-01T10:00:00'),
      checkInTime: '10:00',
      checkOutDate: new Date('2025-11-05T10:00:00'),
      checkOutTime: '10:00',
      duration: 4,
      boardingService: boardingServiceDog._id,
      basePrice: boardingServiceDog.pricing.dog.daily * 4,
      totalPrice: boardingServiceDog.pricing.dog.daily * 4,
      status: 'cancelled',
      channel: 'online',
      cancellationReason: 'Customer changed travel plans',
      cancelledAt: new Date('2025-10-20T14:30:00'),
      cancelledBy: customers[1]._id,
      depositAmount: 400,
      depositStatus: 'refunded',
      createdAt: new Date('2025-10-15T09:00:00') // เพิ่ม createdAt
    });
    
    // ========== EXPIRED BOOKING (Pending but expired) ==========
    // Booking 9: Expired pending booking
    const expiredTime = new Date();
    expiredTime.setHours(expiredTime.getHours() - 5); // 5 hours ago
    const expiredBookingCreatedTime = new Date();
    expiredBookingCreatedTime.setHours(expiredBookingCreatedTime.getHours() - 30); // สร้าง 30 ชั่วโมงที่แล้ว
    
    bookingsData.push({
      customer: customers[2]._id,
      pet: pets[3]._id, // Luna
      zone: catZone._id,
      checkInDate: new Date('2025-12-01T10:00:00'),
      checkInTime: '10:00',
      checkOutDate: new Date('2025-12-05T10:00:00'),
      checkOutTime: '10:00',
      duration: 4,
      boardingService: boardingServiceCat._id,
      basePrice: boardingServiceCat.pricing.cat.daily * 4,
      totalPrice: boardingServiceCat.pricing.cat.daily * 4,
      status: 'pending',
      channel: 'online',
      expiresAt: expiredTime,
      depositAmount: 0,
      depositStatus: 'held',
      createdAt: expiredBookingCreatedTime
    });
    
    const bookings = await Booking.insertMany(bookingsData);
    console.log(`✅ Created ${bookings.length} bookings`);
    console.log(`   - Checked-out: ${bookings.filter(b => b.status === 'checked-out').length}`);
    console.log(`   - Checked-in: ${bookings.filter(b => b.status === 'checked-in').length}`);
    console.log(`   - Confirmed: ${bookings.filter(b => b.status === 'confirmed').length}`);
    console.log(`   - Pending: ${bookings.filter(b => b.status === 'pending').length}`);
    console.log(`   - Cancelled: ${bookings.filter(b => b.status === 'cancelled').length}`);
    console.log(`   - Expired: ${bookings.filter(b => b.isExpired()).length}\n`);
    
    // Update zone occupancy and pet info for checked-in bookings
    const checkedInBookings = bookings.filter(b => b.status === 'checked-in');
    
    for (const booking of checkedInBookings) {
      // Update zone occupancy
      await PetZone.findByIdAndUpdate(booking.zone, { $inc: { occupied: 1 } });
      
      // Update pet with zone info
      const zone = await PetZone.findById(booking.zone);
      await Pet.findByIdAndUpdate(booking.pet, {
        zone: zone._id,
        boardingStartDate: booking.actualCheckInTime,
        boardingEndDate: booking.checkOutDate,
        boardingDays: booking.duration
      });
    }
    
    console.log(`🏠 Zone occupancy updated for ${checkedInBookings.length} checked-in bookings\n`);
    
    // ==================== 7. CREATE PAYMENTS ====================
    console.log('💰 Creating payments...');
    
    const paymentsData = [];
    
    // Payment for completed bookings
    bookings.filter(b => b.status === 'checked-out').forEach((booking, index) => {
      paymentsData.push({
        booking: booking._id,
        customer: booking.customer,
        amount: booking.totalPrice,
        method: index === 0 ? 'credit-card' : 'qr-promptpay',
        status: 'completed',
        channel: 'online',
        paidAt: new Date(booking.actualCheckOutTime),
        receivedBy: staff[0]._id,
        receiptNumber: `RC${Date.now().toString().slice(-8)}${String(index + 1).padStart(3, '0')}`
      });
    });
    
    // Payment for checked-in bookings (completed deposit)
    bookings.filter(b => b.status === 'checked-in').forEach((booking, index) => {
      paymentsData.push({
        booking: booking._id,
        customer: booking.customer,
        amount: booking.depositAmount,
        method: 'bank-transfer',
        status: 'completed',
        channel: 'online',
        paidAt: new Date(booking.actualCheckInTime),
        receivedBy: admin._id,
        receiptNumber: `RC${Date.now().toString().slice(-8)}${String(paymentsData.length + 1).padStart(3, '0')}`,
        notes: 'Deposit payment'
      });
    });
    
    // Payment for confirmed bookings (deposit paid)
    bookings.filter(b => b.status === 'confirmed' && b.depositAmount > 0).forEach((booking, index) => {
      paymentsData.push({
        booking: booking._id,
        customer: booking.customer,
        amount: booking.depositAmount,
        method: 'online',
        status: 'completed',
        channel: 'online',
        paidAt: booking.createdAt,
        receiptNumber: `RC${Date.now().toString().slice(-8)}${String(paymentsData.length + 1).padStart(3, '0')}`,
        notes: 'Deposit payment for future booking'
      });
    });
    
    // Payment for pending bookings
    bookings.filter(b => b.status === 'pending').forEach((booking) => {
      paymentsData.push({
        booking: booking._id,
        customer: booking.customer,
        amount: booking.totalPrice,
        method: 'cash',
        status: 'pending',
        channel: 'online'
      });
    });
    
    // Refund for cancelled booking
    const cancelledBooking = bookings.find(b => b.status === 'cancelled');
    if (cancelledBooking && cancelledBooking.depositAmount > 0) {
      const refundDate = cancelledBooking.cancelledAt || new Date('2025-10-20T14:30:00');
      const paidDate = cancelledBooking.createdAt || new Date('2025-10-15T09:00:00');
      
      paymentsData.push({
        booking: cancelledBooking._id,
        customer: cancelledBooking.customer,
        amount: cancelledBooking.depositAmount,
        method: 'bank-transfer',
        status: 'refunded',
        channel: 'online',
        paidAt: paidDate,
        refund: {
          amount: cancelledBooking.depositAmount,
          reason: 'Booking cancelled by customer',
          refundedAt: refundDate,
          refundedBy: admin._id
        },
        receivedBy: staff[0]._id,
        receiptNumber: `RC${Date.now().toString().slice(-8)}${String(paymentsData.length + 1).padStart(3, '0')}`
      });
    }
    
    const payments = await Payment.insertMany(paymentsData);
    console.log(`✅ Created ${payments.length} payments`);
    console.log(`   - Completed: ${payments.filter(p => p.status === 'completed').length}`);
    console.log(`   - Pending: ${payments.filter(p => p.status === 'pending').length}`);
    console.log(`   - Refunded: ${payments.filter(p => p.status === 'refunded').length}\n`);
    
    // Update bookings with payment references
    for (let i = 0; i < bookings.length; i++) {
      const relatedPayment = payments.find(p => p.booking.toString() === bookings[i]._id.toString());
      if (relatedPayment) {
        await Booking.findByIdAndUpdate(bookings[i]._id, { payment: relatedPayment._id });
      }
    }
    
    // ==================== 8. CREATE REVIEWS ====================
    console.log('⭐ Creating reviews...');
    
    const reviewsData = [];
    
    // Review for Lucky's booking
    const luckyBooking = bookings[0];
    reviewsData.push({
      booking: luckyBooking._id,
      customer: luckyBooking.customer,
      pet: luckyBooking.pet,
      rating: {
        overall: 5,
        cleanliness: 5,
        staff: 5,
        facility: 4,
        value: 5
      },
      comment: 'บริการดีมากครับ พนักงานดูแลสุนัขดีมาก สถานที่สะอาด น้องหมามีความสุขมาก จะกลับมาใช้บริการอีกแน่นอน ขอบคุณทีมงานทุกคนครับ',
      status: 'approved',
      isRecommended: true,
      helpfulCount: 5,
      response: {
        text: 'ขอบคุณมากครับสำหรับรีวิวที่ดี ยินดีให้บริการครับ รอต้อนรับน้อง Lucky อีกนะครับ',
        respondedBy: admin._id,
        respondedAt: new Date('2025-10-06T10:00:00')
      },
      createdAt: new Date('2025-10-05T16:00:00')
    });
    
    // Review for Bella's booking
    const bellaBooking = bookings[1];
    reviewsData.push({
      booking: bellaBooking._id,
      customer: bellaBooking.customer,
      pet: bellaBooking.pet,
      rating: {
        overall: 4,
        cleanliness: 5,
        staff: 4,
        facility: 4,
        value: 4
      },
      comment: 'ดีค่ะ พนักงานดูแลดี สถานที่สะอาด แต่ราคาค่อนข้างแพงไปหน่อย',
      status: 'approved',
      isRecommended: true,
      helpfulCount: 2,
      response: {
        text: 'ขอบคุณสำหรับความคิดเห็นค่ะ เราจะพยายามปรับปรุงเรื่องราคาให้ดียิ่งขึ้นค่ะ',
        respondedBy: staff[1]._id,
        respondedAt: new Date('2025-09-30T14:00:00')
      },
      createdAt: new Date('2025-09-29T15:30:00')
    });
    
    // Pending review (not yet approved by admin) - for Max's booking
    const maxBooking = bookings[2]; // Changed from luckyBooking
    reviewsData.push({
      booking: maxBooking._id,
      customer: maxBooking.customer,
      pet: maxBooking.pet,
      rating: {
        overall: 3,
        cleanliness: 4,
        staff: 3,
        facility: 3,
        value: 3
      },
      comment: 'พอใช้ได้ แต่ควรมีการอัพเดตสถานะให้ชัดเจนกว่านี้',
      status: 'pending',
      isRecommended: false,
      helpfulCount: 0,
      createdAt: new Date('2025-10-25T18:00:00')
    });
    
    const reviews = await Review.insertMany(reviewsData);
    console.log(`✅ Created ${reviews.length} reviews`);
    console.log(`   - Approved: ${reviews.filter(r => r.status === 'approved').length}`);
    console.log(`   - Pending: ${reviews.filter(r => r.status === 'pending').length}\n`);
    
    // ==================== 9. CREATE NOTIFICATIONS ====================
    console.log('🔔 Creating notifications...');
    
    const notificationsData = [];
    
    // ===== PET APPROVAL NOTIFICATIONS =====
    approvedPets.forEach(pet => {
      notificationsData.push({
        user: pet.owner,
        type: 'pet_approval_approved',
        title: '✅ สัตว์เลี้ยงได้รับการอนุมัติ',
        message: `${pet.name} ได้รับการอนุมัติแล้ว${pet.status === 'approved_with_vaccine_required' ? ' (ต้องฉีดวัคซีนตอนเช็คอิน)' : ''} คุณสามารถจองบริการได้ทันที`,
        relatedData: { pet: pet._id },
        read: Math.random() > 0.5,
        channels: ['in-app', 'email'],
        priority: 'high',
        createdAt: pet.approvedAt || new Date()
      });
    });
    
    // Rejected pet notifications
    rejectedPets.forEach(pet => {
      notificationsData.push({
        user: pet.owner,
        type: 'pet_approval_rejected',
        title: '❌ สัตว์เลี้ยงถูกปฏิเสธ',
        message: `${pet.name} ถูกปฏิเสธ เหตุผล: ${pet.rejectionReason}`,
        relatedData: { pet: pet._id },
        read: false,
        channels: ['in-app', 'email'],
        priority: 'urgent',
        createdAt: pet.rejectedAt || new Date()
      });
    });
    
    // Pending pet notifications (for admin/staff)
    pendingPets.forEach(pet => {
      notificationsData.push({
        user: admin._id,
        type: 'system_announcement',
        title: '📋 มีสัตว์เลี้ยงรอการอนุมัติ',
        message: `${pet.name} กำลังรอการอนุมัติจากผู้ดูแลระบบ`,
        relatedData: { pet: pet._id },
        read: false,
        channels: ['in-app'],
        priority: 'medium',
        createdAt: pet.createdAt
      });
    });
    
    // ===== BOOKING NOTIFICATIONS =====
    bookings.filter(b => b.status === 'confirmed' || b.status === 'checked-in').forEach(booking => {
      notificationsData.push({
        user: booking.customer,
        type: 'booking_confirmed',
        title: '✅ การจองได้รับการยืนยัน',
        message: `การจองของคุณสำหรับ ${pets.find(p => p._id.toString() === booking.pet.toString())?.name} ได้รับการยืนยันแล้ว`,
        relatedData: { booking: booking._id, pet: booking.pet },
        read: Math.random() > 0.5,
        channels: ['in-app', 'email'],
        priority: 'high',
        actionUrl: `/bookings/${booking._id}`,
        createdAt: booking.createdAt
      });
    });
    
    // Check-in reminders for confirmed bookings
    bookings.filter(b => b.status === 'confirmed').forEach(booking => {
      const reminderDate = subtractDays(booking.checkInDate, 1);
      notificationsData.push({
        user: booking.customer,
        type: 'check_in_reminder',
        title: '📅 แจ้งเตือน: เช็คอินพรุ่งนี้',
        message: `อย่าลืม! พรุ่งนี้เป็นวันเช็คอินสำหรับ ${pets.find(p => p._id.toString() === booking.pet.toString())?.name}`,
        relatedData: { booking: booking._id, pet: booking.pet },
        read: false,
        channels: ['in-app', 'email', 'sms'],
        priority: 'urgent',
        actionUrl: `/bookings/${booking._id}`,
        createdAt: reminderDate
      });
    });
    
    // Check-out reminders for checked-in bookings
    bookings.filter(b => b.status === 'checked-in').forEach(booking => {
      const reminderDate = subtractDays(booking.checkOutDate, 1);
      notificationsData.push({
        user: booking.customer,
        type: 'check_out_reminder',
        title: '📅 แจ้งเตือน: เช็คเอาท์พรุ่งนี้',
        message: `พรุ่งนี้เป็นวันเช็คเอาท์สำหรับ ${pets.find(p => p._id.toString() === booking.pet.toString())?.name}`,
        relatedData: { booking: booking._id, pet: booking.pet },
        read: false,
        channels: ['in-app', 'email'],
        priority: 'high',
        actionUrl: `/bookings/${booking._id}`,
        createdAt: reminderDate
      });
    });
    
    // Cancelled booking notification
    const cancelledBookingNotif = bookings.find(b => b.status === 'cancelled');
    if (cancelledBookingNotif) {
      notificationsData.push({
        user: cancelledBookingNotif.customer,
        type: 'booking_cancelled',
        title: '🚫 การจองถูกยกเลิก',
        message: 'การจองของคุณถูกยกเลิกแล้ว เงินมัดจำจะถูกคืนภายใน 3-5 วันทำการ',
        relatedData: { booking: cancelledBookingNotif._id, pet: cancelledBookingNotif.pet },
        read: false,
        channels: ['in-app', 'email'],
        priority: 'high',
        createdAt: cancelledBookingNotif.cancelledAt
      });
    }
    
    // ===== PAYMENT NOTIFICATIONS =====
    payments.filter(p => p.status === 'completed').forEach(payment => {
      notificationsData.push({
        user: payment.customer,
        type: 'payment_received',
        title: '💰 ได้รับการชำระเงินแล้ว',
        message: `ได้รับการชำระเงินจำนวน ${payment.amount.toLocaleString()} บาท เรียบร้อยแล้ว${payment.notes ? ` (${payment.notes})` : ''}`,
        relatedData: { payment: payment._id, booking: payment.booking },
        read: Math.random() > 0.3,
        channels: ['in-app', 'email'],
        priority: 'medium',
        createdAt: payment.paidAt || payment.createdAt
      });
    });
    
    payments.filter(p => p.status === 'pending').forEach(payment => {
      notificationsData.push({
        user: payment.customer,
        type: 'payment_pending',
        title: '⏳ รอการชำระเงิน',
        message: `การจองของคุณกำลังรอการชำระเงินจำนวน ${payment.amount.toLocaleString()} บาท`,
        relatedData: { payment: payment._id, booking: payment.booking },
        read: false,
        channels: ['in-app', 'email'],
        priority: 'high',
        actionUrl: `/payments/${payment._id}`,
        createdAt: payment.createdAt
      });
    });
    
    // ===== REVIEW REMINDERS =====
    bookings.filter(b => b.status === 'checked-out').forEach(booking => {
      const hasReview = reviews.some(r => r.booking.toString() === booking._id.toString());
      if (!hasReview) {
        notificationsData.push({
          user: booking.customer,
          type: 'review_reminder',
          title: '⭐ แชร์ประสบการณ์ของคุณ',
          message: `คุณพอใจกับบริการของเราไหม? กรุณาแสดงความคิดเห็นเกี่ยวกับการเข้าพักของ ${pets.find(p => p._id.toString() === booking.pet.toString())?.name}`,
          relatedData: { booking: booking._id, pet: booking.pet },
          read: false,
          channels: ['in-app', 'email'],
          priority: 'low',
          actionUrl: `/bookings/${booking._id}/review`,
          createdAt: addDays(booking.actualCheckOutTime, 1)
        });
      }
    });
    
    // ===== VACCINE REMINDERS =====
    pets.filter(p => p.status === 'approved_with_vaccine_required').forEach(pet => {
      notificationsData.push({
        user: pet.owner,
        type: 'vaccine_reminder',
        title: '💉 แจ้งเตือน: ต้องฉีดวัคซีน',
        message: `${pet.name} ต้องรับวัคซีนในวันเช็คอิน กรุณามาก่อนเวลาเล็กน้อยเพื่อฉีดวัคซีน`,
        relatedData: { pet: pet._id },
        read: false,
        channels: ['in-app', 'email', 'sms'],
        priority: 'urgent',
        createdAt: pet.approvedAt || new Date()
      });
    });
    
    // ===== SYSTEM ANNOUNCEMENTS =====
    customers.forEach(customer => {
      notificationsData.push({
        user: customer._id,
        type: 'system_announcement',
        title: '🎉 ยินดีต้อนรับสู่ Pet Hotel',
        message: 'ขอบคุณที่ใช้บริการ Pet Hotel เรายินดีดูแลสัตว์เลี้ยงของคุณอย่างดีที่สุด',
        read: false,
        channels: ['in-app'],
        priority: 'low',
        createdAt: customer.createdAt
      });
    });
    
    // ===== PROMOTION NOTIFICATIONS =====
    const promotionExpiry = addDays(new Date(), 30);
    customers.forEach(customer => {
      notificationsData.push({
        user: customer._id,
        type: 'promotion',
        title: '🎁 โปรโมชั่นพิเศษ: ลด 20%',
        message: 'จองบริการฝากสัตว์เลี้ยง 7 วันขึ้นไป รับส่วนลด 20% ทันที! (ใช้ได้ถึง 30 วัน)',
        read: false,
        channels: ['in-app', 'email'],
        priority: 'low',
        expiresAt: promotionExpiry,
        createdAt: new Date()
      });
    });
    
    const notifications = await Notification.insertMany(notificationsData);
    console.log(`✅ Created ${notifications.length} notifications`);
    console.log(`   - Read: ${notifications.filter(n => n.read).length}`);
    console.log(`   - Unread: ${notifications.filter(n => !n.read).length}`);
    console.log(`   - By Type:`);
    const notifTypes = [...new Set(notifications.map(n => n.type))];
    notifTypes.forEach(type => {
      console.log(`     • ${type}: ${notifications.filter(n => n.type === type).length}`);
    });
    console.log();
    
    // ==================== 10. UPDATE USER STATS ====================
    console.log('📊 Updating user statistics...');
    
    for (const customer of customers) {
      const customerBookings = bookings.filter(b => 
        b.customer.toString() === customer._id.toString() && 
        b.status === 'checked-out'
      );
      
      const totalSpent = customerBookings.reduce((sum, b) => sum + b.totalPrice, 0);
      
      await User.findByIdAndUpdate(customer._id, {
        'stats.totalBookings': customerBookings.length,
        'stats.totalSpent': totalSpent,
        'stats.lastBookingDate': customerBookings.length > 0 ? 
          customerBookings[customerBookings.length - 1].createdAt : null
      });
    }
    
    console.log('✅ User statistics updated\n');
    
    // ==================== SUMMARY ====================
    console.log('='.repeat(70));
    console.log('📋 SEED DATA SUMMARY');
    console.log('='.repeat(70));
    console.log(`👥 Users: ${users.length}`);
    console.log(`   └─ Admin: 1, Staff: ${staff.length}, Customers: ${customers.length}`);
    console.log(`💉 Vaccine Types: ${vaccineTypes.length}`);
    console.log(`🏢 Services: ${services.length}`);
    console.log(`   └─ Boarding: ${services.filter(s => s.category === 'boarding').length}, Grooming: ${services.filter(s => s.category === 'grooming').length}, Vaccine: ${services.filter(s => s.category === 'vaccine').length}, Addon: ${services.filter(s => s.category === 'addon').length}`);
    console.log(`🏠 Pet Zones: ${zones.length}`);
    zones.forEach(zone => {
      console.log(`   └─ ${zone.zoneName}: ${zone.capacity} slots (${zone.occupied} occupied, ${zone.capacity - zone.occupied} available)`);
    });
    console.log(`🐾 Pets: ${pets.length}`);
    console.log(`   ├─ Approved (fully): ${pets.filter(p => p.status === 'approved').length}`);
    console.log(`   ├─ Approved (vaccine required): ${pets.filter(p => p.status === 'approved_with_vaccine_required').length}`);
    console.log(`   ├─ Pending: ${pendingPets.length}`);
    console.log(`   └─ Rejected: ${rejectedPets.length}`);
    console.log(`📅 Bookings: ${bookings.length}`);
    console.log(`   ├─ Checked-out: ${bookings.filter(b => b.status === 'checked-out').length}`);
    console.log(`   ├─ Checked-in: ${bookings.filter(b => b.status === 'checked-in').length}`);
    console.log(`   ├─ Confirmed: ${bookings.filter(b => b.status === 'confirmed').length}`);
    console.log(`   ├─ Pending: ${bookings.filter(b => b.status === 'pending' && !b.isExpired()).length}`);
    console.log(`   ├─ Expired: ${bookings.filter(b => b.isExpired()).length}`);
    console.log(`   └─ Cancelled: ${bookings.filter(b => b.status === 'cancelled').length}`);
    console.log(`💰 Payments: ${payments.length}`);
    console.log(`   ├─ Completed: ${payments.filter(p => p.status === 'completed').length}`);
    console.log(`   ├─ Pending: ${payments.filter(p => p.status === 'pending').length}`);
    console.log(`   └─ Refunded: ${payments.filter(p => p.status === 'refunded').length}`);
    console.log(`⭐ Reviews: ${reviews.length}`);
    console.log(`   ├─ Approved: ${reviews.filter(r => r.status === 'approved').length}`);
    console.log(`   └─ Pending: ${reviews.filter(r => r.status === 'pending').length}`);
    console.log(`🔔 Notifications: ${notifications.length}`);
    console.log(`   ├─ Read: ${notifications.filter(n => n.read).length}`);
    console.log(`   └─ Unread: ${notifications.filter(n => !n.read).length}`);
    console.log('='.repeat(70));
    
    console.log('\n✨ Database seeding completed successfully!\n');
    
    // ==================== TEST CREDENTIALS ====================
    console.log('='.repeat(70));
    console.log('🔑 TEST CREDENTIALS');
    console.log('='.repeat(70));
    console.log('Admin Account:');
    console.log('  Username: admin');
    console.log('  Password: admin123');
    console.log('  Email: admin@pethotel.com\n');
    
    console.log('Staff Accounts:');
    console.log('  1) Username: staff01 | Password: staff123 | Email: staff01@pethotel.com');
    console.log('  2) Username: staff02 | Password: staff123 | Email: staff02@pethotel.com\n');
    
    console.log('Customer Accounts:');
    console.log('  1) Username: ibeerpro2 | Password: user123 | Email: ibeerpro2@gmail.com');
    console.log('  2) Username: ib55 | Password: user123 | Email: ib55@gmail.com');
    console.log('  3) Username: john_doe | Password: user123 | Email: john.doe@example.com');
    console.log('  4) Username: jane_smith | Password: user123 | Email: jane.smith@example.com');
    console.log('  5) Username: mike_wilson | Password: user123 | Email: mike.wilson@example.com');
    console.log('='.repeat(70));
    
    // ==================== TEST SCENARIOS ====================
    console.log('\n' + '='.repeat(70));
    console.log('🧪 TEST SCENARIOS AVAILABLE');
    console.log('='.repeat(70));
    console.log('✅ Pet Approval System:');
    console.log('   - View approved pets (Lucky, Bella, Max, Luna, Coco)');
    console.log('   - View pending pets (Charlie, Daisy)');
    console.log('   - View rejected pets with history (Bruno, Whiskers)');
    console.log('   - Test resubmission flow\n');
    
    console.log('✅ Booking System:');
    console.log('   - View active bookings (Max, Luna currently checked-in)');
    console.log('   - View future confirmed bookings (Rocky, Milo)');
    console.log('   - View completed bookings (Lucky, Bella)');
    console.log('   - View pending bookings (Coco)');
    console.log('   - View expired bookings (Luna pending expired)');
    console.log('   - View cancelled bookings with refund\n');
    
    console.log('✅ Zone Management:');
    console.log('   - Check zone occupancy and availability');
    console.log('   - Test zone assignment for new bookings\n');
    
    console.log('✅ Vaccine System:');
    console.log('   - Pets with complete vaccines (Lucky, Bella, Luna)');
    console.log('   - Pets requiring vaccination at shop (Rocky, Milo)');
    console.log('   - Test vaccine confirmation tracking\n');
    
    console.log('✅ Payment System:');
    console.log('   - Completed payments with receipts');
    console.log('   - Pending payments');
    console.log('   - Deposit handling (held, used, refunded)');
    console.log('   - Refund processing\n');
    
    console.log('✅ Notification System:');
    console.log('   - All notification types tested');
    console.log('   - Read/unread status');
    console.log('   - Multiple channels (in-app, email, sms)');
    console.log('   - Priority levels\n');
    
    console.log('✅ Review System:');
    console.log('   - Approved reviews with responses');
    console.log('   - Pending reviews');
    console.log('   - Review reminders\n');
    
    console.log('='.repeat(70));
    
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await mongoose.connection.close();
    console.log('\n👋 Database connection closed');
  }
}

// ==================== RUN SEED FUNCTION ====================
seedDatabase()
  .then(() => {
    console.log('\n✅ Seeding process completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Seeding process failed:', error);
    process.exit(1);
  });
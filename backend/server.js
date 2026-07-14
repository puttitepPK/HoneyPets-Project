require('dotenv').config();
const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const cors = require("cors");
const http = require('http');

// Sawgger 
const { swaggerUi, swaggerDocument } = require('./swagger');

const app = express();
const passport = require('./middleware/passport');
const { authenticateToken, authorizeRole } = require('./middleware/authMiddleware');
const { autoUpdatePetStatuses } = require('./utils/bookingAutoExpire');

// 📌 Routes เดิม
const apiAuthRoutes = require("./routes/apiAuthRoutes");
const apiProtectRoutes = require("./routes/apiProtectRoutes");
// const apiPublicRoutes = require("./routes/apiPublicRoutes");
const apiPetRoutes = require("./routes/apiPetRoutes");
const apiAdminRoutes = require("./routes/apiAdminRoutes");
const apiNotificationRoutes = require("./routes/apiNotificationRoutes");

// ✨ Routes ใหม่ที่ต้องเพิ่ม
const apiServiceRoutes = require("./routes/apiServiceRoutes");
const apiBookingRoutes = require("./routes/apiBookingRoutes");
const apiVaccineRoutes = require("./routes/apiVaccineRoutes");
const apiVaccineManagementRoutes = require("./routes/apiVaccineManagementRoutes");
const apiPaymentReviewRoutes = require("./routes/apiPaymentReviewRoutes");
const apiZoneRoutes = require("./routes/apiZoneRoutes");
const apiAdminBookingsRoutes = require("./routes/apiAdminBookingsRoutes"); // 🆕 Admin Bookings Dashboard
const apiPetHistoryRoutes = require("./routes/apiPetHistoryRoutes"); // 🆕 Pet History
const apiReviewRoutes = require("./routes/apiReviewRoutes"); // 🆕 Service Reviews
const apiPromotionRoutes = require("./routes/apiPromotionRoutes"); // 🆕 Promotions

const { initializeSocket } = require('./socketConfig');
const { initializeDefaultPromotions } = require('./services/promotionService');


app.use(passport.initialize());

const errorHandler = require("./middleware/errorHandler");

const PORT = process.env.PORT || 3000;

// Connect to MongoDB
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/pet-homey-2";
mongoose.connect(MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
  .then(async () => {
    console.log("✅ Connected to MongoDB");

    // Initialize default promotions
    await initializeDefaultPromotions();

    // Initialize cron jobs
    const cron = require('node-cron');
    const { autoExpireBookings, autoCancelOverdueBookings } = require('./utils/bookingAutoExpire');

    // Auto-expire pending bookings every hour
    cron.schedule('0 * * * *', async () => {
      console.log('\n🔄 [CRON] Running booking auto-expiration...');
      try {
        const result = await autoExpireBookings();
        if (result.success) {
          console.log(`✅ [CRON] Processed ${result.expiredCount} expired bookings`);
        } else {
          console.error(`❌ [CRON] Error:`, result.error);
        }
      } catch (error) {
        console.error('❌ [CRON] Unexpected error:', error);
      }
    });

    // Auto-cancel overdue bookings every hour
    cron.schedule('0 * * * *', async () => {
      console.log('\n🔄 [CRON] Running overdue booking auto-cancellation...');
      try {
        const result = await autoCancelOverdueBookings();
        if (result.success) {
          console.log(`✅ [CRON] Processed ${result.cancelledCount} overdue bookings`);
        } else {
          console.error(`❌ [CRON] Error:`, result.error);
        }
      } catch (error) {
        console.error('❌ [CRON] Unexpected error:', error);
      }
    });

    cron.schedule('* * * * *', async () => {
      try {
        const result = await autoUpdatePetStatuses();
        if (result.success) {
          if (result.updatedCount > 0) {
            console.log(`🔄 [CRON] Pet status auto-update processed ${result.updatedCount}/${result.total} pets`);
          }
        } else {
          console.error('❌ [CRON] Error:', result.error);
        }
      } catch (error) {
        console.error('❌ [CRON] Unexpected error:', error);
      }
    });

    console.log('⏰ Cron jobs initialized');
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err);
    process.exit(1);
  });

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.IO
initializeSocket(server);
console.log("✅ Socket.IO initialized");

// Middleware
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));
app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5500'
  ],
  credentials: true
}));

// Log middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Default route
app.get("/", (req, res) => {
  res.json({
    message: "🐾 Pet Hotel API is running",
    version: "2.0.0",
    status: "active",
    endpoints: {
      auth: "/api/auth",
      services: "/api/services",
      bookings: "/api/bookings",
      payments: "/api/payments",
      reviews: "/api/reviews",
      reports: "/api/reports",
      pets: "/api/pets",
      notifications: "/api/notifications",
      admin: "/api/admin",
      public: "/api/public",
      vaccine: "/api/vaccines",
      vaccineManagement: "/api/vaccine-management",
      zones: "/api/zones",
      promotions: "/api/promotions",
      petHistory: "/api/pet-history",
      protected: "/api/protect"
    },
    documentation: "/api-docs"
  });
});

// ============================================
// ⭐⭐⭐ SWAGGER UI - ต้องอยู่ก่อน API routes ⭐⭐⭐
// ============================================
app.use('/api-docs', swaggerUi.serve);
app.get('/api-docs', swaggerUi.setup(swaggerDocument, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: "Pet Care API Documentation",
  customfavIcon: "/favicon.ico"
}));

// เพิ่ม endpoint เพื่อดาวน์โหลด swagger.json
app.get('/api-docs.json', (req, res) => {
  res.json(swaggerDocument);
});

// ============================================
// 🔗 เชื่อม Routes
// ============================================

// Authentication & User Management
app.use("/api/auth", apiAuthRoutes);
// app.use("/api/public", apiPublicRoutes);
app.use("/api/protect", apiProtectRoutes);

// 🆕 Core Business Routes
app.use("/api/services", apiServiceRoutes);
app.use("/api/bookings", apiBookingRoutes);
app.use("/api/vaccines", apiVaccineRoutes);
app.use("/api/vaccine-management", apiVaccineManagementRoutes);
app.use("/api/zones", apiZoneRoutes);
app.use("/api/reviews", apiReviewRoutes); // 🆕 Service Reviews
app.use("/api/promotions", apiPromotionRoutes); // 🆕 Promotions

// Pet Management
app.use("/api/pets", apiPetRoutes);

// 🆕 Pet History
app.use("/api/pet-history", apiPetHistoryRoutes);

// 🆕 Payments, Reviews & Reports (ใช้ prefix /api)
app.use("/api", apiPaymentReviewRoutes);

// Notifications
app.use("/api/notifications", apiNotificationRoutes);

// Admin
app.use("/api/admin", apiAdminRoutes);
app.use("/api/admin", apiAdminBookingsRoutes); // 🆕 Admin Bookings Management

app.post(
  "/api/system/auto-update-pet-statuses",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const result = await autoUpdatePetStatuses();
      if (!result.success) {
        return res.status(500).json({
          success: false,
          message: "Failed to auto update pet statuses",
          error: result.error,
        });
      }

      res.json({
        success: true,
        message: "Pet statuses updated",
        data: {
          updated: result.updatedCount,
          total: result.total,
        },
      });
    } catch (error) {
      console.error("Error in auto-update pet statuses route:", error);
      res.status(500).json({
        success: false,
        message: "Failed to auto update pet statuses",
      });
    }
  }
);

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
    availableRoutes: [
      "/api-docs",           // 📚 API Documentation
      "/api-docs.json",      // 📄 Swagger JSON
      "/api/auth",
      "/api/services",
      "/api/bookings",
      "/api/vaccines",
      "/api/vaccine-management",
      "/api/zones", 
      "/api/payments",
      "/api/reviews",
      "/api/reports",
      "/api/pets",
      "/api/pet-history", 
      "/api/notifications",
      "/api/admin",
      "/api/protect",
      "/api/promotions" 
    ]
  });
});


// Error handling
app.use(errorHandler);

// Start server
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🔌 Socket.IO server ready`);
  console.log(`\n📚 API Documentation: http://localhost:${PORT}/api-docs`);
  console.log(`📄 Swagger JSON: http://localhost:${PORT}/api-docs.json`);
  console.log('\n🐾 Pet Hotel Management System');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Available Endpoints:');
  console.log('  📝 Auth:         /api/auth');
  console.log('  🏨 Services:     /api/services');
  console.log('  📅 Bookings:     /api/bookings');
  console.log('  💰 Payments:     /api/payments');
  console.log('  ⭐ Reviews:      /api/reviews');
  console.log('  📊 Reports:      /api/reports');
  console.log('  🐾 Pets:         /api/pets');
  console.log('  🔔 Notifications:/api/notifications');
  console.log('  👑 Admin:        /api/admin');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
});
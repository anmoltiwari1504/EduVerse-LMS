
const express = require("express");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const mongoose = require("mongoose");
const requestLogger = require("../middlewares/requestLogger.middleware.js");
const { sanitizeRequest } = require("../middlewares/sanitize.middleware.js");

const authRoutes = require("../routes/auth.route.js");
const adminRoutes = require("../routes/admin.route.js");
const courseRoutes = require("../routes/course.route.js");
const studentRoutes = require("../routes/student.route.js");
const smartbookRoutes = require("../routes/smartbook.route.js");
const paymentRoutes = require("../routes/payment.route.js");
const instructorRoutes = require("../routes/instructor.route.js");
const mediaRoutes = require("../routes/media.route.js");
const notificationRoutes = require("../routes/notification.route.js");
const supportRoutes = require("../routes/support.route.js");
const announcementRoutes = require("../routes/announcement.route.js");
const adminAuthRoutes = require("../routes/adminAuth.route.js");
const aiRoutes = require("../routes/ai.route.js");
const contactRoutes = require("../routes/contact.route.js");

const maintenance = require("../middlewares/maintenance.middleware.js");
const { errorHandler } = require("../middlewares/error.middleware.js");
const { serveImage } = require("../utils/imageStore.js");

const server = express();

// --------------------------------------
// CORS CONFIGURATION
// --------------------------------------

const isProduction = process.env.NODE_ENV === "production";

const allowedOrigins = [
  // local development only
  ...(isProduction ? [] : ["http://localhost:5173"]),
  "https://edu-verse-lms-liard.vercel.app",
  // production frontend(s): comma-separated list in CLIENT_URL (e.g. your Vercel domain)
  ...(process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean),
];

// Remove duplicate origins
const origins = [...new Set(allowedOrigins)];

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests without an Origin header
    if (!origin) {
      return callback(null, true);
    }

    if (origins.includes(origin)) {
      return callback(null, true);
    }

    // In local development, allow any localhost / 127.0.0.1 port (e.g. 5173, 5174)
    if (!isProduction && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }

    return callback(null, false);
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
  ],

  optionsSuccessStatus: 204,
};

// CORS must run before routes and other middleware
server.use(cors(corsOptions));

// --------------------------------------
// TRUST PROXY
// --------------------------------------

if (process.env.TRUST_PROXY) {
  server.set(
    "trust proxy",
    Number(process.env.TRUST_PROXY) || 1
  );
}

// --------------------------------------
// SECURITY & BODY PARSING
// --------------------------------------
server.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
server.use(requestLogger);

server.use(express.json({ limit: "1mb" }));
server.use(express.urlencoded({ extended: true }));

server.use(morgan("dev"));

// Sanitize incoming requests
server.use(sanitizeRequest);

// --------------------------------------
// HEALTH CHECK
// --------------------------------------

server.get("/", (req, res) => {
  res.send("LMS API Running...");
});

server.get("/api/v1/health", (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;

  res.status(dbUp ? 200 : 503).json({
    success: dbUp,
    status: dbUp ? "ok" : "degraded",
    db: dbUp ? "connected" : "disconnected",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// --------------------------------------
// STATIC FILES
// --------------------------------------

// profile photos and course thumbnails live in MongoDB (Render's disk is wiped on every deploy/restart)
server.get("/uploads/avatars/:filename", serveImage("avatars"));
server.get("/uploads/thumbnails/:filename", serveImage("thumbnails"));

server.use(
  "/uploads",
  express.static(
    path.join(__dirname, "../../uploads"),
    {
      dotfiles: "deny",
      index: false,
    }
  )
);

// --------------------------------------
// API ROUTES
// --------------------------------------

server.use("/api/v1/auth", authRoutes);

server.use("/api/v1/anmol-auth", adminAuthRoutes);

server.use("/api/v1/anmol", adminRoutes);

// Public + student routes
server.use("/api/v1/course", maintenance, courseRoutes);

server.use("/api/v1/student", maintenance, studentRoutes);

server.use("/api/v1/smartbook", maintenance, smartbookRoutes);

server.use("/api/v1/payment", maintenance, paymentRoutes);

server.use("/api/v1/instructor", maintenance, instructorRoutes);

server.use("/api/v1/media", mediaRoutes);

server.use(
  "/api/v1/notifications",
  maintenance,
  notificationRoutes
);

server.use("/api/v1/support", supportRoutes);

server.use(
  "/api/v1/announcements",
  maintenance,
  announcementRoutes
);

server.use("/api/v1/ai", maintenance, aiRoutes);

server.use("/api/v1/contact", contactRoutes);

// --------------------------------------
// 404 HANDLER
// --------------------------------------

server.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// --------------------------------------
// GLOBAL ERROR HANDLER
// --------------------------------------

server.use(errorHandler);

module.exports = server;

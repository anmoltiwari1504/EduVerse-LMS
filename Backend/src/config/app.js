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
const paymentRoutes = require("../routes/payment.route.js");
const instructorRoutes = require("../routes/instructor.route.js");
const mediaRoutes = require("../routes/media.route.js");
const notificationRoutes = require("../routes/notification.route.js");
const supportRoutes = require("../routes/support.route.js");
const announcementRoutes = require("../routes/announcement.route.js");
const adminAuthRoutes = require("../routes/adminAuth.route.js");
const maintenance = require("../middlewares/maintenance.middleware.js");
const { errorHandler } = require("../middlewares/error.middleware.js");

const server = express();
server.use(cors({
  origin: "https://edu-verse-lms-liard.vercel.app",
  credentials: true
}));

// behind nginx / a load balancer set TRUST_PROXY=1 so req.ip (rate limits, email security info) is the real client IP
if (process.env.TRUST_PROXY) server.set("trust proxy", Number(process.env.TRUST_PROXY) || 1);

// CLIENT_URL can hold several origins separated by commas
// const origins = (process.env.CLIENT_URL || "http://localhost:5173" || "http://localhost:5174")
//   .split(",")
//   .map((o) => o.trim())
//   .filter(Boolean);


// <<<<<<< HEAD
// server.use(cors({
//   origin: origins,
//   credentials: true,
//   exposedHeaders: ["Retry-After"]
// }));
// secure HTTP headers (HSTS, nosniff, frame protection, CSP). Images are allowed cross-origin because the
// React app runs on another origin and loads profile photos from /uploads.
// server.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
// server.use(requestLogger);
// =======
server.use(express.json());
server.use(morgan("dev"));
// >>>>>>> cca1939 (API Changes)

server.use(express.json({ limit: "1mb" }));
server.use(sanitizeRequest); // strips MongoDB operators from body and query

server.get("/", (req, res) => {
  res.send("LMS API Running...");
});

// health check for load balancers and uptime monitors. Returns no secrets or config.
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

// uploaded files (profile photos) are public so <img> tags can load them
server.use("/uploads", express.static(path.join(__dirname, "../../uploads"), { dotfiles: "deny", index: false }));

server.use("/api/v1/auth", authRoutes);
server.use("/api/v1/anmol-auth", adminAuthRoutes);   // OTP + password sign-in for admins (public, throttled)
server.use("/api/v1/anmol", adminRoutes);

// public + student routes respect maintenance mode
server.use("/api/v1/course", maintenance, courseRoutes);
server.use("/api/v1/student", maintenance, studentRoutes);
server.use("/api/v1/payment", maintenance, paymentRoutes);
server.use("/api/v1/instructor", maintenance, instructorRoutes);
server.use("/api/v1/media", mediaRoutes);
server.use("/api/v1/notifications", maintenance, notificationRoutes);
server.use("/api/v1/support", supportRoutes);          // not behind maintenance: people can still report problems
server.use("/api/v1/announcements", maintenance, announcementRoutes);

server.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

server.use(errorHandler);

module.exports = server;

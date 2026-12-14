const express = require("express");
const path = require("path");
const cors = require("cors");
const morgan = require("morgan");

const authRoutes = require("../routes/auth.route.js");
const adminRoutes = require("../routes/admin.route.js");
const courseRoutes = require("../routes/course.route.js");
const studentRoutes = require("../routes/student.route.js");
const paymentRoutes = require("../routes/payment.route.js");
const instructorRoutes = require("../routes/instructor.route.js");
const notificationRoutes = require("../routes/notification.route.js");
const adminAuthRoutes = require("../routes/adminAuth.route.js");
const maintenance = require("../middlewares/maintenance.middleware.js");
const { errorHandler } = require("../middlewares/error.middleware.js");

const server = express();

// behind nginx / a load balancer set TRUST_PROXY=1 so req.ip (rate limits, email security info) is the real client IP
if (process.env.TRUST_PROXY) server.set("trust proxy", Number(process.env.TRUST_PROXY) || 1);

// CLIENT_URL can hold several origins separated by commas
const origins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

server.use(cors({
  origin: origins,
  credentials: true,
  exposedHeaders: ["Retry-After"]
}));
server.use(express.json());
server.use(morgan("dev"));

// uploaded files (profile photos) are public so <img> tags can load them
server.use("/uploads", express.static(path.join(__dirname, "../../uploads")));

server.get("/", (req, res) => {
  res.send("LMS API Running...");
});

server.use("/api/v1/auth", authRoutes);
server.use("/api/v1/anmol-auth", adminAuthRoutes);   // OTP + password sign-in for admins (public, throttled)
server.use("/api/v1/anmol", adminRoutes);

// public + student routes respect maintenance mode
server.use("/api/v1/course", maintenance, courseRoutes);
server.use("/api/v1/student", maintenance, studentRoutes);
server.use("/api/v1/payment", maintenance, paymentRoutes);
server.use("/api/v1/instructor", maintenance, instructorRoutes);
server.use("/api/v1/notifications", maintenance, notificationRoutes);

server.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

server.use(errorHandler);

module.exports = server;

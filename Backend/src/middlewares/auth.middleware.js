const jwt = require("jsonwebtoken");
const Visiter = require("../models/Visiter.model");
const AdminSession = require("../models/adminSession.model");

const ADMIN_INACTIVITY_MS = (Number(process.env.ADMIN_INACTIVITY_MINUTES) || 30) * 60 * 1000;

const readToken = (req) => {
  const h = req.headers.authorization;
  return h && h.startsWith("Bearer") ? h.split(" ")[1] : undefined;
};

// Requires a valid access token. Sets req.user (without password).
exports.protect = async (req, res, next) => {
  try {
    const token = readToken(req);

    if (!token) {
      return res.status(401).json({ success: false, message: "Not authorized" });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    } catch (err) {
      // frontend can call POST /auth/refresh when it sees TOKEN_EXPIRED
      return res.status(401).json({
        success: false,
        message: err.name === "TokenExpiredError" ? "Token expired" : "Token invalid",
        code: err.name === "TokenExpiredError" ? "TOKEN_EXPIRED" : "TOKEN_INVALID"
      });
    }

    const user = await Visiter.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({ success: false, message: "User not found" });
    }

    if (user.status === "blocked") {
      return res.status(403).json({ success: false, message: "Your account has been blocked" });
    }

    if (user.role === "admin" && decoded.sid) {
      const session = await AdminSession.findOne({ sessionId: decoded.sid, adminId: user._id });
      if (!session || session.revokedAt || session.expiresAt < new Date()) {
        return res.status(401).json({ success: false, message: "Admin session expired", code: "SESSION_REVOKED" });
      }
      if (Date.now() - new Date(session.lastActivityAt).getTime() > ADMIN_INACTIVITY_MS) {
        session.revokedAt = new Date();
        await session.save().catch(() => {});
        return res.status(401).json({ success: false, message: "Session timed out due to inactivity", code: "SESSION_REVOKED" });
      }
      AdminSession.updateOne({ _id: session._id }, { $set: { lastActivityAt: new Date() } }).catch(() => {});
      req.adminSessionId = decoded.sid;
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: "Token invalid" });
  }
};

// Like protect, but never fails: used on public routes that show extra data to logged-in users.
exports.optionalAuth = async (req, res, next) => {
  try {
    const token = readToken(req);
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      const user = await Visiter.findById(decoded.id).select("-password");
      if (user && user.status !== "blocked") req.user = user;
    }
  } catch {
    // ignore: treat as anonymous
  }
  next();
};

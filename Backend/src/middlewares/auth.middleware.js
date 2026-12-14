const jwt = require("jsonwebtoken");
const Visiter = require("../models/Visiter.model");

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

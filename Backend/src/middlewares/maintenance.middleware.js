const { getSettings } = require("../utils/settings");
const jwt = require("jsonwebtoken");

// When Admin > Settings > Maintenance mode is ON, everything except /admin and /auth returns 503.
// Admins who send their token still get through.
module.exports = async (req, res, next) => {
  try {
    const { maintenanceMode } = await getSettings();
    if (!maintenanceMode) return next();

    const h = req.headers.authorization;
    if (h && h.startsWith("Bearer")) {
      try {
        const decoded = jwt.verify(h.split(" ")[1], process.env.JWT_ACCESS_SECRET);
        if (decoded.role === "admin") return next();
      } catch {
        // fall through to 503
      }
    }

    return res.status(503).json({
      success: false,
      message: "The platform is under maintenance. Please try again later.",
      code: "MAINTENANCE"
    });
  } catch (err) {
    next(err);
  }
};

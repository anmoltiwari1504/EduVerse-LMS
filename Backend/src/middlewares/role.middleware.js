

// instructor features need an approved (active) instructor account, not just the role
exports.requireApprovedInstructor = (req, res, next) => {
  if (req.user?.role !== "instructor" || req.user?.status !== "active") {
    return res.status(403).json({ success: false, message: "Your instructor account is not approved" });
  }
  next();
};

exports.authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }
    next();
  };
};
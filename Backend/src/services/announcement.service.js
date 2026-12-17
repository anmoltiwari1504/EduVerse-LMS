const AppError = require("../utils/AppError");

// Visible state, derived from status and dates. "live" means shown on dashboards right now.
const announcementState = (a, now = new Date()) => {
  if (a.status === "archived") return "archived";
  if (a.status === "draft") return "draft";
  if (a.publishAt && now < new Date(a.publishAt)) return "scheduled";
  if (a.expiresAt && now > new Date(a.expiresAt)) return "expired";
  return "live";
};

// expiry must come after the moment it starts (publishAt, or now when not scheduled)
const checkAnnouncementWindow = ({ publishAt, expiresAt }, now = new Date()) => {
  if (!expiresAt) return;
  const start = publishAt ? new Date(publishAt) : now;
  if (new Date(expiresAt) <= start) throw new AppError("Expiry must be after the publish time", 400);
};

// audience match for a signed-in role
const audienceFor = (role) => ({ $in: ["all", role] });

module.exports = { announcementState, checkAnnouncementWindow, audienceFor };

const Activity = require("../models/activity.model");

// Fire-and-forget: a failed log entry must never break the request.
const logActivity = (type, text, tone = "indigo", actorId) => {
  Activity.create({ type, text, tone, actorId }).catch((err) =>
    console.error("activity log failed:", err.message)
  );
};

module.exports = { logActivity };

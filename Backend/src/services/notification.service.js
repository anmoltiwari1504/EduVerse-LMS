const Notification = require("../models/notification.model");

// Fire-and-forget: a failed notification must never break the request that triggered it.
const notifyUser = (userId, data) =>
  Notification.create({ recipient: userId, ...data }).catch((err) =>
    console.error("notification failed:", err.message)
  );

const notifyRole = (audience, data) =>
  Notification.create({ audience, ...data }).catch((err) =>
    console.error("notification failed:", err.message)
  );

// Notifications visible to a signed-in account: its own, plus those for its role.
const visibleTo = (user) => ({
  $or: [{ recipient: user._id }, { audience: user.role }],
});

module.exports = { notifyUser, notifyRole, visibleTo };

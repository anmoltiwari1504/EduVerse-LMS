// Announcements shown to signed-in users on their dashboards.
const Announcement = require("../models/announcement.model");
const { announcementState } = require("../services/announcement.service");

// GET /announcements/active — live announcements for the caller's role, newest first
exports.getActive = async (req, res, next) => {
  try {
    const now = new Date();
    const role = req.user.role;
    const rows = await Announcement.find({ status: "published", audience: { $in: ["all", role] } })
      .sort({ publishAt: -1, createdAt: -1 }).limit(100).lean();
    const live = rows
      .filter((a) => announcementState(a, now) === "live")
      .slice(0, 5)
      .map((a) => ({ id: a._id, title: a.title, body: a.body, audience: a.audience, publishedAt: a.publishedAt || a.createdAt, expiresAt: a.expiresAt || null }));
    res.status(200).json({ success: true, announcements: live });
  } catch (error) {
    next(error);
  }
};

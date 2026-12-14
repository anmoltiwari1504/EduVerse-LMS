const Notification = require("../models/notification.model");
const AppError = require("../utils/AppError");
const { assertId } = require("../utils/helpers");
const { visibleTo } = require("../services/notification.service");

exports.list = async (req, res, next) => {
  try {
    const me = req.user._id;
    const [items, unreadCount] = await Promise.all([
      Notification.find(visibleTo(req.user)).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.countDocuments({ $and: [visibleTo(req.user), { readBy: { $ne: me } }] }),
    ]);

    res.status(200).json({
      success: true,
      unreadCount,
      notifications: items.map((n) => ({
        _id: n._id,
        type: n.type,
        title: n.title,
        message: n.message,
        link: n.link,
        createdAt: n.createdAt,
        read: (n.readBy || []).some((id) => String(id) === String(me)),
      })),
    });
  } catch (error) {
    next(error);
  }
};

exports.markAllRead = async (req, res, next) => {
  try {
    await Notification.updateMany(visibleTo(req.user), { $addToSet: { readBy: req.user._id } });
    res.status(200).json({ success: true, message: "All notifications marked as read" });
  } catch (error) {
    next(error);
  }
};

exports.markRead = async (req, res, next) => {
  try {
    assertId(req.params.id, "notification id");
    const result = await Notification.updateOne(
      { _id: req.params.id, ...visibleTo(req.user) },
      { $addToSet: { readBy: req.user._id } }
    );
    if (!result.matchedCount) throw new AppError("Notification not found", 404);
    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};

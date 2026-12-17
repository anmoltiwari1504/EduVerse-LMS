// Admin management of platform announcements. State (live, scheduled, expired) is derived from status and dates.
const Announcement = require("../models/announcement.model");
const AuditLog = require("../models/auditLog.model");
const AppError = require("../utils/AppError");
const { recordAudit, diffFields } = require("../utils/audit");
const { announcementState, checkAnnouncementWindow } = require("../services/announcement.service");
const { assertId, pageMeta, parsePagination } = require("../utils/helpers");

const present = (a, now = new Date()) => ({
  id: a._id,
  title: a.title,
  body: a.body,
  audience: a.audience,
  status: a.status,
  state: announcementState(a, now),
  publishAt: a.publishAt || null,
  expiresAt: a.expiresAt || null,
  publishedAt: a.publishedAt || null,
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
});

const findAnnouncement = async (id) => {
  assertId(id, "announcement id");
  const a = await Announcement.findById(id);
  if (!a) throw new AppError("Announcement not found", 404);
  return a;
};

const toDate = (v) => (v === null || v === undefined || v === "" ? undefined : new Date(v));

// GET /anmol/announcements?state=all|draft|scheduled|live|expired|archived&audience=&page=&limit=
exports.list = async (req, res, next) => {
  try {
    const now = new Date();
    const paging = parsePagination(req.query, 10);
    const filter = {};
    if (req.query.audience && ["all", "student", "instructor"].includes(req.query.audience)) filter.audience = req.query.audience;
    const rows = await Announcement.find(filter).sort({ createdAt: -1 }).lean();
    const states = { draft: 0, scheduled: 0, live: 0, expired: 0, archived: 0 };
    rows.forEach((a) => { states[announcementState(a, now)] += 1; });
    const want = req.query.state && req.query.state !== "all" ? req.query.state : null;
    const filtered = want ? rows.filter((a) => announcementState(a, now) === want) : rows;
    const page = filtered.slice(paging.skip, paging.skip + paging.limit);
    res.status(200).json({ success: true, ...pageMeta(filtered.length, paging), counts: states, announcements: page.map((a) => present(a, now)) });
  } catch (error) {
    next(error);
  }
};

// POST /anmol/announcements
exports.create = async (req, res, next) => {
  try {
    const b = req.body;
    const now = new Date();
    const publishAt = toDate(b.publishAt);
    const expiresAt = toDate(b.expiresAt);
    checkAnnouncementWindow({ publishAt, expiresAt }, now);
    const a = await Announcement.create({
      title: b.title, body: b.body, audience: b.audience, status: b.status,
      publishAt, expiresAt,
      publishedAt: b.status === "published" ? now : undefined,
      createdBy: req.user._id, updatedBy: req.user._id,
    });
    await recordAudit(req, {
      action: "announcement.created", resourceType: "announcement", resourceId: a._id,
      summary: `Created announcement “${a.title}”`, details: { audience: a.audience, status: a.status },
    });
    res.status(201).json({ success: true, message: "Announcement saved", announcement: present(a, now) });
  } catch (error) {
    next(error);
  }
};

// PUT /anmol/announcements/:id
exports.update = async (req, res, next) => {
  try {
    const a = await findAnnouncement(req.params.id);
    const b = req.body;
    const now = new Date();
    const merged = {
      publishAt: b.publishAt !== undefined ? toDate(b.publishAt) : a.publishAt,
      expiresAt: b.expiresAt !== undefined ? toDate(b.expiresAt) : a.expiresAt,
    };
    checkAnnouncementWindow(merged, now);
    const before = a.toObject();
    a.set({ ...b, publishAt: merged.publishAt || undefined, expiresAt: merged.expiresAt || undefined, updatedBy: req.user._id });
    await a.save();
    const changes = diffFields(before, a.toObject(), ["title", "body", "audience", "publishAt", "expiresAt"]);
    if (Object.keys(changes).length) {
      await recordAudit(req, {
        action: "announcement.updated", resourceType: "announcement", resourceId: a._id,
        summary: `Updated announcement “${a.title}”`, details: { changes: Object.keys(changes) },
      });
    }
    res.status(200).json({ success: true, message: "Announcement updated", announcement: present(a, now) });
  } catch (error) {
    next(error);
  }
};

// PATCH /anmol/announcements/:id/status  { status: draft | published | archived }
exports.setStatus = async (req, res, next) => {
  try {
    const a = await findAnnouncement(req.params.id);
    const next_ = req.body.status;
    if (a.status === next_) throw new AppError(`Announcement is already ${next_}`, 409);
    const from = a.status;
    a.status = next_;
    if (next_ === "published" && !a.publishedAt) a.publishedAt = new Date();
    a.updatedBy = req.user._id;
    await a.save();
    const action = next_ === "published" ? "announcement.published" : next_ === "archived" ? "announcement.archived" : "announcement.unpublished";
    await recordAudit(req, {
      action, resourceType: "announcement", resourceId: a._id,
      summary: `${next_ === "published" ? "Published" : next_ === "archived" ? "Archived" : "Moved to draft"} “${a.title}”`,
      details: { from, to: next_ },
    });
    res.status(200).json({ success: true, message: `Announcement ${next_}`, announcement: present(a) });
  } catch (error) {
    next(error);
  }
};

// DELETE /anmol/announcements/:id — only drafts and archived items can be removed
exports.remove = async (req, res, next) => {
  try {
    const a = await findAnnouncement(req.params.id);
    if (a.status === "published") throw new AppError("Archive a published announcement before deleting it", 409);
    const title = a.title;
    await a.deleteOne();
    await recordAudit(req, {
      action: "announcement.deleted", resourceType: "announcement", resourceId: req.params.id,
      summary: `Deleted announcement “${title}”`,
    });
    res.status(200).json({ success: true, message: "Announcement deleted" });
  } catch (error) {
    next(error);
  }
};

// GET /anmol/announcements/:id/history
exports.history = async (req, res, next) => {
  try {
    assertId(req.params.id, "announcement id");
    const rows = await AuditLog.find({ resourceType: "announcement", resourceId: req.params.id })
      .sort({ createdAt: -1 }).limit(200).lean();
    res.status(200).json({ success: true, count: rows.length, history: rows });
  } catch (error) {
    next(error);
  }
};

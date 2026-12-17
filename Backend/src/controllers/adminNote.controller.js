const AdminNote = require("../models/adminNote.model");
const AppError = require("../utils/AppError");
const { assertId, escapeRegex } = require("../utils/helpers");

exports.listNotes = async (req, res, next) => {
  try {
    const filter = { adminId: req.user._id };
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), "i");
      filter.$or = [{ title: rx }, { content: rx }, { tag: rx }];
    }
    const notes = await AdminNote.find(filter).sort({ pinned: -1, updatedAt: -1 }).lean();
    res.status(200).json({ success: true, notes });
  } catch (error) {
    next(error);
  }
};

exports.createNote = async (req, res, next) => {
  try {
    const { title, content, tag, pinned } = req.body || {};
    if (!title || !String(title).trim()) throw new AppError("Title is required", 400);
    const note = await AdminNote.create({
      adminId: req.user._id,
      title: String(title).trim(),
      content: String(content || "").trim(),
      tag: String(tag || "Personal").trim() || "Personal",
      pinned: !!pinned,
    });
    res.status(201).json({ success: true, message: "Note saved", note });
  } catch (error) {
    next(error);
  }
};

exports.updateNote = async (req, res, next) => {
  try {
    assertId(req.params.id, "note id");
    const note = await AdminNote.findOne({ _id: req.params.id, adminId: req.user._id });
    if (!note) throw new AppError("Note not found", 404);

    const { title, content, tag, pinned } = req.body || {};
    if (title !== undefined) {
      if (!String(title).trim()) throw new AppError("Title cannot be empty", 400);
      note.title = String(title).trim();
    }
    if (content !== undefined) note.content = String(content).trim();
    if (tag !== undefined) note.tag = String(tag).trim() || "Personal";
    if (pinned !== undefined) note.pinned = !!pinned;

    await note.save();
    res.status(200).json({ success: true, message: "Note updated", note });
  } catch (error) {
    next(error);
  }
};

exports.deleteNote = async (req, res, next) => {
  try {
    assertId(req.params.id, "note id");
    const deleted = await AdminNote.findOneAndDelete({ _id: req.params.id, adminId: req.user._id });
    if (!deleted) throw new AppError("Note not found", 404);
    res.status(200).json({ success: true, message: "Note deleted" });
  } catch (error) {
    next(error);
  }
};

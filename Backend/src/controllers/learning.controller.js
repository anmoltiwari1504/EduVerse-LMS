const path = require("path");
const fs = require("fs");
const Course = require("../models/course.model");
const Lecture = require("../models/lecture.model");
const LectureProgress = require("../models/lectureProgress.model");
const LectureNote = require("../models/lectureNote.model");
const Bookmark = require("../models/bookmark.model");
const CourseReview = require("../models/courseReview.model");
const CourseResource = require("../models/courseResource.model");
const AppError = require("../utils/AppError");
const { assertId, parsePagination } = require("../utils/helpers");
const { PRIVATE_DIR, removeStoredFile } = require("../utils/resourceUpload");
const { resourceMetaSchema } = require("../validators/learning.schema");
const {
  assertEnrolled, findLectureInCourse, findPublishedCourse, recomputeRating,
  recommendCourses, authorName,
} = require("../services/learning.service");

const MAX_NOTES_PER_LECTURE = 100;
const MAX_RESOURCES_PER_COURSE = 50;

// ================= VIDEO RESUME =================
// PUT /student/courses/:courseId/lectures/:lectureId/position   { seconds, duration }
exports.savePosition = async (req, res, next) => {
  try {
    const { courseId, lectureId } = req.params;
    assertId(courseId, "course id");
    assertId(lectureId, "lecture id");
    await assertEnrolled(req.user._id, courseId);
    await findLectureInCourse(lectureId, courseId);

    const duration = Math.max(0, Number(req.body.duration) || 0);
    // never store a position past the end of the video
    const seconds = Math.min(Math.max(0, Number(req.body.seconds) || 0), duration || Infinity);

    const progress = await LectureProgress.findOneAndUpdate(
      { userId: req.user._id, lectureId },
      { $set: { courseId, position: seconds, duration, lastWatchedAt: new Date() } },
      { upsert: true, new: true }
    );
    res.status(200).json({ success: true, position: progress.position, duration: progress.duration });
  } catch (error) {
    next(error);
  }
};

// ================= NOTES =================
const notePayload = (n) => ({ id: n._id, lectureId: n.lectureId, content: n.content, createdAt: n.createdAt, updatedAt: n.updatedAt });

// GET /student/courses/:courseId/lectures/:lectureId/notes
exports.listLectureNotes = async (req, res, next) => {
  try {
    const { courseId, lectureId } = req.params;
    assertId(courseId, "course id");
    assertId(lectureId, "lecture id");
    await assertEnrolled(req.user._id, courseId);
    await findLectureInCourse(lectureId, courseId);

    const notes = await LectureNote.find({ userId: req.user._id, lectureId }).sort({ createdAt: 1 }).lean();
    res.status(200).json({ success: true, notes: notes.map(notePayload) });
  } catch (error) {
    next(error);
  }
};

// GET /student/courses/:courseId/notes  (all of the student's notes in the course)
exports.listCourseNotes = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    assertId(courseId, "course id");
    await assertEnrolled(req.user._id, courseId);

    const notes = await LectureNote.find({ userId: req.user._id, courseId }).sort({ createdAt: 1 }).lean();
    const lectures = await Lecture.find({ courseId }).select("title lectureOrder").lean();
    const titles = new Map(lectures.map((l) => [String(l._id), l.title]));
    res.status(200).json({
      success: true,
      notes: notes.map((n) => ({ ...notePayload(n), lectureTitle: titles.get(String(n.lectureId)) || "Lecture" })),
    });
  } catch (error) {
    next(error);
  }
};

// POST /student/courses/:courseId/lectures/:lectureId/notes   { content }
exports.createNote = async (req, res, next) => {
  try {
    const { courseId, lectureId } = req.params;
    assertId(courseId, "course id");
    assertId(lectureId, "lecture id");
    await assertEnrolled(req.user._id, courseId);
    await findLectureInCourse(lectureId, courseId);

    const count = await LectureNote.countDocuments({ userId: req.user._id, lectureId });
    if (count >= MAX_NOTES_PER_LECTURE) throw new AppError(`You can keep up to ${MAX_NOTES_PER_LECTURE} notes per lecture`, 400);

    const note = await LectureNote.create({ userId: req.user._id, courseId, lectureId, content: req.body.content });
    res.status(201).json({ success: true, note: notePayload(note) });
  } catch (error) {
    next(error);
  }
};

// PUT /student/notes/:noteId   { content }   (owner only)
exports.updateNote = async (req, res, next) => {
  try {
    assertId(req.params.noteId, "note id");
    const note = await LectureNote.findOne({ _id: req.params.noteId, userId: req.user._id });
    if (!note) throw new AppError("Note not found", 404);
    note.content = req.body.content;
    await note.save();
    res.status(200).json({ success: true, note: notePayload(note) });
  } catch (error) {
    next(error);
  }
};

// DELETE /student/notes/:noteId   (owner only)
exports.deleteNote = async (req, res, next) => {
  try {
    assertId(req.params.noteId, "note id");
    const note = await LectureNote.findOneAndDelete({ _id: req.params.noteId, userId: req.user._id });
    if (!note) throw new AppError("Note not found", 404);
    res.status(200).json({ success: true, message: "Note deleted" });
  } catch (error) {
    next(error);
  }
};

// ================= BOOKMARKS =================
const bookmarkPayload = (b) => ({
  id: b._id,
  courseId: b.courseId?._id || b.courseId,
  course: b.courseId && b.courseId.title ? { title: b.courseId.title, slug: b.courseId.slug, thumbnail: b.courseId.thumbnail } : null,
  lectureId: b.lectureId?._id || null,
  lectureTitle: b.lectureId && b.lectureId.title ? b.lectureId.title : null,
  createdAt: b.createdAt,
});

// GET /student/bookmarks
exports.listBookmarks = async (req, res, next) => {
  try {
    const items = await Bookmark.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .populate("courseId", "title slug thumbnail")
      .populate("lectureId", "title")
      .lean();
    // drop bookmarks whose course or lecture was deleted
    const bookmarks = items.filter((b) => b.courseId && b.courseId.title).map(bookmarkPayload);
    res.status(200).json({ success: true, bookmarks });
  } catch (error) {
    next(error);
  }
};

// POST /student/bookmarks   { courseId, lectureId? }
exports.createBookmark = async (req, res, next) => {
  try {
    const { courseId, lectureId } = req.body;
    await findPublishedCourse(courseId);
    if (lectureId) {
      await assertEnrolled(req.user._id, courseId); // lecture bookmarks are for enrolled students
      await findLectureInCourse(lectureId, courseId);
    }

    const existing = await Bookmark.findOne({ userId: req.user._id, courseId, lectureId: lectureId || null });
    if (existing) return res.status(200).json({ success: true, created: false, bookmark: { id: existing._id } });

    const created = await Bookmark.create({ userId: req.user._id, courseId, lectureId: lectureId || null });
    res.status(201).json({ success: true, created: true, bookmark: { id: created._id } });
  } catch (error) {
    next(error);
  }
};

// DELETE /student/bookmarks/:bookmarkId   (owner only)
exports.deleteBookmark = async (req, res, next) => {
  try {
    assertId(req.params.bookmarkId, "bookmark id");
    const removed = await Bookmark.findOneAndDelete({ _id: req.params.bookmarkId, userId: req.user._id });
    if (!removed) throw new AppError("Bookmark not found", 404);
    res.status(200).json({ success: true, message: "Bookmark removed" });
  } catch (error) {
    next(error);
  }
};

// ================= REVIEWS =================
const reviewPayload = (r) => ({
  id: r._id,
  rating: r.rating,
  comment: r.comment,
  createdAt: r.createdAt,
  author: authorName(r.userId),
});

// GET /course/:courseId/reviews?page&limit  (public; includes the caller's own review when logged in)
exports.getCourseReviews = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    assertId(courseId, "course id");
    const course = await findPublishedCourse(courseId);
    const paging = parsePagination(req.query, 10, 50);

    const [reviews, total, mine] = await Promise.all([
      CourseReview.find({ courseId })
        .sort({ createdAt: -1 })
        .skip(paging.skip)
        .limit(paging.limit)
        .populate("userId", "firstname lastname")
        .lean(),
      CourseReview.countDocuments({ courseId }),
      req.user ? CourseReview.findOne({ courseId, userId: req.user._id }).lean() : null,
    ]);

    res.status(200).json({
      success: true,
      ratingsAverage: course.ratingsAverage || 0,
      ratingsCount: course.ratingsCount || 0,
      total,
      page: paging.page,
      limit: paging.limit,
      reviews: reviews.map(reviewPayload),
      myReview: mine ? { id: mine._id, rating: mine.rating, comment: mine.comment } : null,
    });
  } catch (error) {
    next(error);
  }
};

// POST /student/courses/:courseId/reviews   { rating, comment? }  (enrolled students; one per course, editable)
exports.upsertReview = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    assertId(courseId, "course id");
    await assertEnrolled(req.user._id, courseId);
    await findPublishedCourse(courseId);

    const existing = await CourseReview.findOne({ courseId, userId: req.user._id }).select("_id").lean();
    const review = await CourseReview.findOneAndUpdate(
      { courseId, userId: req.user._id },
      { $set: { rating: req.body.rating, comment: req.body.comment || "" } },
      { upsert: true, new: true, runValidators: true }
    );
    const summary = await recomputeRating(courseId);
    res.status(existing ? 200 : 201).json({
      success: true,
      message: existing ? "Review updated" : "Thanks for your review!",
      review: { id: review._id, rating: review.rating, comment: review.comment },
      ...summary,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /student/courses/:courseId/reviews   (own review only)
exports.deleteReview = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    assertId(courseId, "course id");
    const removed = await CourseReview.findOneAndDelete({ courseId, userId: req.user._id });
    if (!removed) throw new AppError("You have not reviewed this course", 404);
    const summary = await recomputeRating(courseId);
    res.status(200).json({ success: true, message: "Review deleted", ...summary });
  } catch (error) {
    next(error);
  }
};

// ================= COURSE RESOURCES =================
const resourcePayload = (r) => ({
  id: r._id,
  title: r.title,
  description: r.description,
  fileName: r.fileName,
  mimeType: r.mimeType,
  size: r.size,
  createdAt: r.createdAt,
});

// GET /student/courses/:courseId/resources   (enrolled)
exports.listStudentResources = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    assertId(courseId, "course id");
    await assertEnrolled(req.user._id, courseId);
    const items = await CourseResource.find({ courseId }).sort({ createdAt: -1 }).lean();
    res.status(200).json({ success: true, resources: items.map(resourcePayload) });
  } catch (error) {
    next(error);
  }
};

// GET /student/resources/:resourceId/download   (enrolled students only; file is streamed, never public)
exports.downloadResource = async (req, res, next) => {
  try {
    assertId(req.params.resourceId, "resource id");
    const resource = await CourseResource.findById(req.params.resourceId).lean();
    if (!resource) throw new AppError("Resource not found", 404);
    await assertEnrolled(req.user._id, resource.courseId);

    const file = path.join(PRIVATE_DIR, path.basename(resource.storedName));
    if (!fs.existsSync(file)) throw new AppError("File is no longer available", 404);
    res.download(file, resource.fileName, (err) => {
      if (err && !res.headersSent) next(err);
    });
  } catch (error) {
    next(error);
  }
};

// instructor: the course must belong to this instructor
const assertCourseOwner = async (courseId, userId) => {
  assertId(courseId, "course id");
  const course = await Course.findById(courseId).select("instructorId").lean();
  if (!course || String(course.instructorId) !== String(userId)) throw new AppError("Course not found", 404);
  return course;
};

// GET /instructor/courses/:courseId/resources
exports.listInstructorResources = async (req, res, next) => {
  try {
    await assertCourseOwner(req.params.courseId, req.user._id);
    const items = await CourseResource.find({ courseId: req.params.courseId }).sort({ createdAt: -1 }).lean();
    res.status(200).json({ success: true, resources: items.map(resourcePayload) });
  } catch (error) {
    next(error);
  }
};

// POST /instructor/courses/:courseId/resources   multipart: file + title + description?
exports.uploadResource = async (req, res, next) => {
  const dropFile = () => req.file && removeStoredFile(req.file.filename);
  try {
    await assertCourseOwner(req.params.courseId, req.user._id);
    if (!req.file) throw new AppError("Choose a file to upload", 400);

    const meta = resourceMetaSchema.safeParse(req.body || {});
    if (!meta.success) throw new AppError(meta.error.issues[0].message, 400);

    const count = await CourseResource.countDocuments({ courseId: req.params.courseId });
    if (count >= MAX_RESOURCES_PER_COURSE) throw new AppError(`A course can have up to ${MAX_RESOURCES_PER_COURSE} resources`, 400);

    const resource = await CourseResource.create({
      courseId: req.params.courseId,
      title: meta.data.title,
      description: meta.data.description,
      fileName: req.file.originalname.replace(/[\r\n"]/g, "").slice(0, 200),
      storedName: req.file.filename,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: req.user._id,
    });
    res.status(201).json({ success: true, resource: resourcePayload(resource) });
  } catch (error) {
    dropFile(); // never keep a file whose record was not saved
    next(error);
  }
};

// DELETE /instructor/courses/:courseId/resources/:resourceId
exports.deleteResource = async (req, res, next) => {
  try {
    await assertCourseOwner(req.params.courseId, req.user._id);
    assertId(req.params.resourceId, "resource id");
    const resource = await CourseResource.findOneAndDelete({ _id: req.params.resourceId, courseId: req.params.courseId });
    if (!resource) throw new AppError("Resource not found", 404);
    removeStoredFile(resource.storedName);
    res.status(200).json({ success: true, message: "Resource deleted" });
  } catch (error) {
    next(error);
  }
};

// ================= RECOMMENDATIONS & LEARNING SUMMARY =================
// GET /student/recommendations?limit=6
exports.getRecommendations = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 6, 1), 12);
    const courses = await recommendCourses(req.user._id, limit);
    res.status(200).json({ success: true, courses });
  } catch (error) {
    next(error);
  }
};

// GET /student/learning-summary: recently watched lectures, recently used courses and saved items
exports.getLearningSummary = async (req, res, next) => {
  try {
    const recent = await LectureProgress.find({ userId: req.user._id })
      .sort({ lastWatchedAt: -1 })
      .limit(20)
      .populate("courseId", "title slug thumbnail")
      .populate("lectureId", "title")
      .lean();
    const live = recent.filter((r) => r.courseId && r.courseId.title && r.lectureId && r.lectureId.title);

    const seen = new Set();
    const recentCourses = [];
    for (const r of live) {
      const key = String(r.courseId._id);
      if (seen.has(key)) continue;
      seen.add(key);
      recentCourses.push({ id: r.courseId._id, title: r.courseId.title, slug: r.courseId.slug, thumbnail: r.courseId.thumbnail, lastWatchedAt: r.lastWatchedAt });
    }

    const recentlyWatched = live.slice(0, 5).map((r) => ({
      courseId: r.courseId._id,
      courseTitle: r.courseId.title,
      courseSlug: r.courseId.slug,
      lectureId: r.lectureId._id,
      lectureTitle: r.lectureId.title,
      position: r.position,
      duration: r.duration,
      percent: r.duration ? Math.min(100, Math.round((r.position / r.duration) * 100)) : 0,
      lastWatchedAt: r.lastWatchedAt,
    }));

    const bookmarks = await Bookmark.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate("courseId", "title slug thumbnail")
      .populate("lectureId", "title")
      .lean();
    const bookmarkItems = bookmarks.filter((b) => b.courseId && b.courseId.title).slice(0, 6).map(bookmarkPayload);

    res.status(200).json({ success: true, recentCourses: recentCourses.slice(0, 4), recentlyWatched, bookmarks: bookmarkItems });
  } catch (error) {
    next(error);
  }
};

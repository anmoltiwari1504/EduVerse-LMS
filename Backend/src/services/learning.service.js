const mongoose = require("mongoose");
const EnrolledUser = require("../models/enrolledUser.model");
const Lecture = require("../models/lecture.model");
const Course = require("../models/course.model");
const CourseReview = require("../models/courseReview.model");
const LectureProgress = require("../models/lectureProgress.model");
const Bookmark = require("../models/bookmark.model");
const AppError = require("../utils/AppError");

const ACTIVE = ["active", "completed"];

const isEnrolled = async (userId, courseId) =>
  !!(await EnrolledUser.exists({ userId, courseId, status: { $in: ACTIVE } }));

const assertEnrolled = async (userId, courseId) => {
  if (!(await isEnrolled(userId, courseId))) throw new AppError("You are not enrolled in this course", 403);
};

// a lecture must belong to the course in the URL, otherwise a student could attach data to another course
const findLectureInCourse = async (lectureId, courseId) => {
  const lecture = await Lecture.findOne({ _id: lectureId, courseId }).lean();
  if (!lecture) throw new AppError("Lecture not found in this course", 404);
  return lecture;
};

const findPublishedCourse = async (courseId) => {
  const course = await Course.findOne({ _id: courseId, isPublished: true }).lean();
  if (!course) throw new AppError("Course not found", 404);
  return course;
};

// keeps Course.ratingsAverage / ratingsCount in step with the reviews collection
const recomputeRating = async (courseId) => {
  const [agg] = await CourseReview.aggregate([
    { $match: { courseId: new mongoose.Types.ObjectId(courseId) } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  const ratingsAverage = agg ? Math.round(agg.avg * 10) / 10 : 0;
  const ratingsCount = agg ? agg.count : 0;
  await Course.updateOne({ _id: courseId }, { $set: { ratingsAverage, ratingsCount } });
  return { ratingsAverage, ratingsCount };
};

// lectureId -> { position, duration, lastWatchedAt } for one student and course
const positionsFor = async (userId, courseId) => {
  const rows = await LectureProgress.find({ userId, courseId })
    .select("lectureId position duration lastWatchedAt").lean();
  return Object.fromEntries(rows.map((r) => [
    String(r.lectureId),
    { position: r.position, duration: r.duration, lastWatchedAt: r.lastWatchedAt },
  ]));
};

// Recommendations come from the student's own signals in the database:
// categories of enrolled courses (weight 3) and bookmarked courses (weight 2).
// Without signals it falls back to the best-rated published courses.
const recommendCourses = async (userId, limit = 6) => {
  const [enrolled, bookmarks] = await Promise.all([
    EnrolledUser.find({ userId, status: { $in: ACTIVE } }).select("courseId").lean(),
    Bookmark.find({ userId, lectureId: null }).select("courseId").lean(),
  ]);
  const enrolledIds = enrolled.map((e) => String(e.courseId));
  const enrolledSet = new Set(enrolledIds);
  const bookmarkedIds = bookmarks.map((b) => String(b.courseId));
  const signalIds = [...new Set([...enrolledIds, ...bookmarkedIds])];
  // never suggest a course the student already owns or has saved
  const excludeIds = [...new Set([...enrolledIds, ...bookmarkedIds])];

  const signalCourses = signalIds.length
    ? await Course.find({ _id: { $in: signalIds } }).select("category").lean()
    : [];
  const categoryWeight = new Map();
  for (const c of signalCourses) {
    const weight = enrolledSet.has(String(c._id)) ? 3 : 2;
    categoryWeight.set(c.category, (categoryWeight.get(c.category) || 0) + weight);
  }

  const candidates = await Course.find({
    isPublished: true,
    _id: { $nin: excludeIds.map((id) => new mongoose.Types.ObjectId(id)) },
  })
    .select("title slug thumbnail instructor category level price ratingsAverage ratingsCount")
    .sort({ ratingsAverage: -1, createdAt: -1 })
    .limit(500)
    .lean();

  const hasSignals = categoryWeight.size > 0;
  const inCategories = candidates.filter((c) => categoryWeight.has(c.category));
  // when nothing matches the student's categories, fall back to the best-rated courses
  const pool = hasSignals && inCategories.length ? inCategories : candidates;
  const usingCategories = hasSignals && inCategories.length > 0;
  const scored = pool
    .map((c) => ({
      ...c,
      score: (categoryWeight.get(c.category) || 0) * 10 + (c.ratingsAverage || 0) * 2 + Math.min(c.ratingsCount || 0, 50) / 25,
      reason: usingCategories
        ? `Because you're interested in ${c.category}`
        : "Highly rated by other students",
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ score, ...c }) => ({ ...c, id: c._id }));
};

const authorName = (v) => {
  if (!v) return "Student";
  const last = v.lastname ? ` ${v.lastname.charAt(0).toUpperCase()}.` : "";
  return `${v.firstname || "Student"}${last}`;
};

module.exports = {
  ACTIVE, isEnrolled, assertEnrolled, findLectureInCourse, findPublishedCourse,
  recomputeRating, positionsFor, recommendCourses, authorName,
};

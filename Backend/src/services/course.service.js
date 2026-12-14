const mongoose = require("mongoose");
const Lecture = require("../models/lecture.model");
const EnrolledUser = require("../models/enrolledUser.model");
const Certificate = require("../models/certificate.model");
const { slugify } = require("../utils/helpers");
const Course = require("../models/course.model");

const toIds = (ids) => ids.map((i) => new mongoose.Types.ObjectId(String(i)));

// Map<courseId, number of active/completed students>
const studentCounts = async (courseIds) => {
  if (!courseIds.length) return new Map();
  const rows = await EnrolledUser.aggregate([
    { $match: { courseId: { $in: toIds(courseIds) }, status: { $in: ["active", "completed"] } } },
    { $group: { _id: "$courseId", n: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
};

// Map<courseId, number of lectures>
const lectureCounts = async (courseIds) => {
  if (!courseIds.length) return new Map();
  const rows = await Lecture.aggregate([
    { $match: { courseId: { $in: toIds(courseIds) } } },
    { $group: { _id: "$courseId", n: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
};

// Map<courseId, Lecture[]> sorted by lectureOrder
const lecturesByCourse = async (courseIds) => {
  const map = new Map();
  if (!courseIds.length) return map;
  const lectures = await Lecture.find({ courseId: { $in: courseIds } })
    .sort({ lectureOrder: 1, createdAt: 1 })
    .lean();
  for (const l of lectures) {
    const k = String(l.courseId);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(l);
  }
  return map;
};

// unique url slug from a title
const uniqueSlug = async (title, ignoreId) => {
  const base = slugify(title) || "course";
  let slug = base;
  let i = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await Course.exists({ slug, ...(ignoreId ? { _id: { $ne: ignoreId } } : {}) })) {
    i += 1;
    slug = `${base}-${i}`;
  }
  return slug;
};

// progress of one enrollment given the course's lectures.
// Only lectures that still exist count, and each lecture counts once (even if a duplicate entry slipped in).
const progressOf = (enrollment, lectures = []) => {
  const existing = new Set(lectures.map((l) => String(l._id)));
  const seen = new Map();
  for (const c of enrollment.completedLectures || []) {
    const id = String(c.lectureId);
    if (existing.has(id) && !seen.has(id)) seen.set(id, c);
  }
  const total = lectures.length;
  return {
    completedLessons: seen.size,
    totalLessons: total,
    progress: total ? Math.min(Math.round((seen.size / total) * 100), 100) : 0,
    doneIds: new Set(seen.keys()),
    doneEntries: [...seen.values()],
  };
};

// EV-<course initials>-<4 digits>, unique
const issueCertificate = async (user, course) => {
  const existing = await Certificate.findOne({ userId: user._id, courseId: course._id });
  if (existing) return { certificate: existing, created: false };

  const initials =
    (course.slug || course.title || "CRS")
      .split(/[^a-zA-Z0-9]+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join("")
      .slice(0, 4)
      .toUpperCase() || "CRS";

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = `EV-${initials}-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      // eslint-disable-next-line no-await-in-loop
      const certificate = await Certificate.create({
        userId: user._id,
        courseId: course._id,
        studentName: user.name || `${user.firstname} ${user.lastname}`,
        courseTitle: course.title,
        code,
      });
      return { certificate, created: true };
    } catch (err) {
      if (err.code !== 11000) throw err;
      // duplicate: either the code (retry) or a parallel request already issued it
      // eslint-disable-next-line no-await-in-loop
      const again = await Certificate.findOne({ userId: user._id, courseId: course._id });
      if (again) return { certificate: again, created: false };
    }
  }
  throw new Error("Could not generate a unique certificate code");
};

module.exports = {
  toIds, studentCounts, lectureCounts, lecturesByCourse, uniqueSlug, progressOf, issueCertificate,
};

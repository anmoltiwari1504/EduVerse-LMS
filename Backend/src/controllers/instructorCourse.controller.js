const Course = require("../models/course.model");
const Lecture = require("../models/lecture.model");
const EnrolledUser = require("../models/enrolledUser.model");
const Assignment = require("../models/assignment.model");
const Submission = require("../models/submission.model");
const CourseResource = require("../models/courseResource.model");
const CourseReview = require("../models/courseReview.model");
const LectureProgress = require("../models/lectureProgress.model");
const LectureNote = require("../models/lectureNote.model");
const Bookmark = require("../models/bookmark.model");
const AppError = require("../utils/AppError");
const { logActivity } = require("../utils/activity");
const { assertId, escapeRegex, parsePagination, pageMeta, pick } = require("../utils/helpers");
const { removeVideoFile } = require("../utils/videoUpload");
const { removeThumbnailFile } = require("../utils/thumbnailUpload");
const { studentCounts, lectureCounts, uniqueSlug } = require("../services/course.service");
const { findOwnedCourse, deleteCourseFiles, groupSections } = require("../services/instructor.service");
const { lectureVideoUrl } = require("../utils/mediaToken");

const COURSE_FIELDS = ["title", "description", "category", "level", "price", "duration", "thumbnail", "isPublished"];
const LECTURE_FIELDS = ["title", "section", "videoUrl", "notes", "lectureOrder", "isFreePreview"];

const instructorName = (user) => `${user.firstname || ""} ${user.lastname || ""}`.trim() || "Instructor";

// the Lecture documents of a course, sorted for the outline
const courseLectures = (courseId) => Lecture.find({ courseId }).sort({ lectureOrder: 1, createdAt: 1 }).lean();

// ================= COURSES =================

// GET /instructor/courses?status=all|published|draft&search=&page=&limit=
exports.listCourses = async (req, res, next) => {
  try {
    const { status = "all", search } = req.validatedQuery;
    const { page, limit, skip } = parsePagination(req.validatedQuery, 12, 100);

    const filter = { instructorId: req.user._id };
    if (status === "published") filter.isPublished = true;
    if (status === "draft") filter.isPublished = false;
    if (search) filter.title = new RegExp(escapeRegex(search.trim()), "i");

    const [courses, total] = await Promise.all([
      Course.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Course.countDocuments(filter),
    ]);
    const ids = courses.map((c) => c._id);
    const [students, lessons] = await Promise.all([studentCounts(ids), lectureCounts(ids)]);

    res.status(200).json({
      success: true,
      ...pageMeta(total, { page, limit }),
      courses: courses.map((c) => ({
        ...c,
        students: students.get(String(c._id)) || 0,
        lessons: lessons.get(String(c._id)) || 0,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// POST /instructor/courses
exports.createCourse = async (req, res, next) => {
  try {
    const data = pick(req.body, COURSE_FIELDS);
    // a new course is always a draft; it goes live through the publish endpoint, which checks for lectures
    data.isPublished = false;
    data.slug = await uniqueSlug(data.title);
    data.instructor = instructorName(req.user);
    data.instructorId = req.user._id; // always the signed-in instructor, never from the body
    if (data.thumbnail === undefined) data.thumbnail = "";

    const course = await Course.create(data);
    logActivity("course_created", `Instructor created “${course.title}”`, "indigo", req.user._id);
    res.status(201).json({ success: true, message: "Course created", course });
  } catch (error) {
    next(error);
  }
};

// GET /instructor/courses/:courseId
exports.getCourse = async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const [students, lessons] = await Promise.all([studentCounts([course._id]), lectureCounts([course._id])]);
    res.status(200).json({
      success: true,
      course: { ...course.toObject(), students: students.get(String(course._id)) || 0, lessons: lessons.get(String(course._id)) || 0 },
    });
  } catch (error) {
    next(error);
  }
};

// PUT /instructor/courses/:courseId
exports.updateCourse = async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const data = pick(req.body, COURSE_FIELDS);

    // a replaced uploaded thumbnail is removed from disk
    if (data.thumbnail !== undefined && data.thumbnail !== course.thumbnail && course.thumbnail?.startsWith("/uploads/thumbnails/")) {
      removeThumbnailFile(course.thumbnail);
    }

    // slug stays the same on edit so existing links keep working
    if (data.isPublished === true && course.moderationStatus === "suspended") {
      throw new AppError("This course is suspended by the platform and cannot be published.", 403);
    }
    course.set(data);
    if (course.isPublished) {
      const lectures = await Lecture.exists({ courseId: course._id });
      if (!lectures) throw new AppError("Add at least one lecture before publishing", 400);
    }
    await course.save();
    res.status(200).json({ success: true, message: "Course updated", course });
  } catch (error) {
    next(error);
  }
};

// PUT /instructor/courses/:courseId/publish  and  /unpublish
const setPublished = (value) => async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    if (value && course.moderationStatus === "suspended") {
      throw new AppError("This course is suspended by the platform and cannot be published.", 403);
    }
    if (value) {
      const lectures = await Lecture.exists({ courseId: course._id });
      if (!lectures) throw new AppError("Add at least one lecture before publishing", 400);
    }
    course.isPublished = value;
    await course.save();
    res.status(200).json({ success: true, message: value ? "Course published" : "Course moved to drafts", course });
  } catch (error) {
    next(error);
  }
};
exports.publishCourse = setPublished(true);
exports.unpublishCourse = setPublished(false);

// DELETE /instructor/courses/:courseId  (blocked when students are enrolled)
exports.deleteCourse = async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const enrolled = await EnrolledUser.countDocuments({ courseId: course._id });
    if (enrolled > 0) {
      throw new AppError(`This course has ${enrolled} enrollment(s). Unpublish it instead of deleting.`, 409);
    }

    await deleteCourseFiles(course);
    const assignments = await Assignment.find({ courseId: course._id }).select("_id").lean();
    await Submission.deleteMany({ assignmentId: { $in: assignments.map((a) => a._id) } });
    await Assignment.deleteMany({ courseId: course._id });
    await CourseResource.deleteMany({ courseId: course._id });
    await CourseReview.deleteMany({ courseId: course._id });
    await Lecture.deleteMany({ courseId: course._id });
    await course.deleteOne();

    res.status(200).json({ success: true, message: "Course deleted" });
  } catch (error) {
    next(error);
  }
};

// POST /instructor/courses/:courseId/thumbnail   (multipart, field "thumbnail", already type-checked)
exports.uploadThumbnail = async (req, res, next) => {
  try {
    if (!req.file) throw new AppError("Choose an image to upload", 400);
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const old = course.thumbnail;
    course.thumbnail = `/uploads/thumbnails/${req.file.filename}`;
    await course.save();
    if (old && old !== course.thumbnail) removeThumbnailFile(old);
    res.status(200).json({ success: true, message: "Thumbnail updated", course });
  } catch (error) {
    if (req.file) removeThumbnailFile(`/uploads/thumbnails/${req.file.filename}`);
    next(error);
  }
};

// GET /instructor/courses/:courseId/preview
// The course as students will see it (including drafts), with the outline grouped into sections.
exports.previewCourse = async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const [students, lectures] = await Promise.all([studentCounts([course._id]), courseLectures(course._id)]);
    const me = req.user;
    const sections = groupSections(lectures).map((s) => ({
      title: s.title,
      lectures: s.lectures.map((l) => ({
        id: l._id,
        title: l.title,
        isFreePreview: !!l.isFreePreview,
        hasVideo: !!(l.videoFile || l.videoUrl),
        videoUrl: lectureVideoUrl(l),
      })),
    }));
    res.status(200).json({
      success: true,
      course: { ...course.toObject(), students: students.get(String(course._id)) || 0, lessons: lectures.length },
      instructor: { name: instructorName(me), avatar: me.avatar || "", expertise: me.expertise || "", bio: me.bio || "", socialLinks: me.socialLinks || {} },
      sections,
      isDraft: !course.isPublished,
    });
  } catch (error) {
    next(error);
  }
};

// ================= LECTURES =================

// GET /instructor/courses/:courseId/lectures  -> grouped into sections
exports.listLectures = async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const lectures = await courseLectures(course._id);
    const sections = groupSections(lectures).map((s) => ({
      title: s.title,
      lectures: s.lectures.map((l) => ({
        id: l._id,
        title: l.title,
        section: l.section || "General",
        lectureOrder: l.lectureOrder,
        videoUrl: l.videoUrl || "",
        hasUploadedVideo: !!l.videoFile,
        notes: l.notes || "",
        isFreePreview: !!l.isFreePreview,
      })),
    }));
    res.status(200).json({ success: true, count: lectures.length, sections });
  } catch (error) {
    next(error);
  }
};

// lectures are only editable through a course the instructor owns
const findOwnedLecture = async (userId, lectureId) => {
  assertId(lectureId, "lecture id");
  const lecture = await Lecture.findById(lectureId);
  if (!lecture) throw new AppError("Lecture not found", 404);
  await findOwnedCourse(userId, lecture.courseId);
  return lecture;
};

// POST /instructor/courses/:courseId/lectures
exports.createLecture = async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const data = pick(req.body, LECTURE_FIELDS);
    if (data.lectureOrder === undefined) {
      const last = await Lecture.findOne({ courseId: course._id }).sort({ lectureOrder: -1 }).select("lectureOrder").lean();
      data.lectureOrder = (last?.lectureOrder || 0) + 1;
    }
    data.isFreePreview = !!data.isFreePreview;
    const lecture = await Lecture.create({ ...data, courseId: course._id });
    res.status(201).json({ success: true, message: "Lecture added", lecture });
  } catch (error) {
    next(error);
  }
};

// PUT /instructor/lectures/:lectureId
exports.updateLecture = async (req, res, next) => {
  try {
    const lecture = await findOwnedLecture(req.user._id, req.params.lectureId);
    const data = pick(req.body, LECTURE_FIELDS);

    // giving an external link replaces any uploaded video
    if (data.videoUrl) {
      removeVideoFile(lecture.videoFile);
      lecture.videoFile = undefined;
    }
    lecture.set(data);
    await lecture.save();
    res.status(200).json({ success: true, message: "Lecture updated", lecture });
  } catch (error) {
    next(error);
  }
};

// DELETE /instructor/lectures/:lectureId
exports.deleteLecture = async (req, res, next) => {
  try {
    const lecture = await findOwnedLecture(req.user._id, req.params.lectureId);
    removeVideoFile(lecture.videoFile);
    await EnrolledUser.updateMany({ courseId: lecture.courseId }, { $pull: { completedLectures: { lectureId: lecture._id } } });
    await LectureProgress.deleteMany({ lectureId: lecture._id });
    await LectureNote.deleteMany({ lectureId: lecture._id });
    await Bookmark.deleteMany({ lectureId: lecture._id });
    await lecture.deleteOne();
    res.status(200).json({ success: true, message: "Lecture deleted" });
  } catch (error) {
    next(error);
  }
};

// PUT /instructor/courses/:courseId/lectures/reorder   body: { items: [{ id, section, lectureOrder }] }
exports.reorderLectures = async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const { items } = req.body;
    const ids = items.map((i) => i.id);
    if (new Set(ids).size !== ids.length) throw new AppError("Each lecture can appear only once", 400);

    const owned = await Lecture.countDocuments({ _id: { $in: ids }, courseId: course._id });
    if (owned !== ids.length) throw new AppError("Some lectures do not belong to this course", 400);

    await Lecture.bulkWrite(items.map((i) => ({
      updateOne: { filter: { _id: i.id, courseId: course._id }, update: { $set: { section: i.section, lectureOrder: i.lectureOrder } } },
    })));
    res.status(200).json({ success: true, message: "Lectures reordered" });
  } catch (error) {
    next(error);
  }
};

// PUT /instructor/courses/:courseId/sections/rename   body: { from, to }
exports.renameSection = async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const { from, to } = req.body;
    const result = await Lecture.updateMany({ courseId: course._id, section: from }, { $set: { section: to } });
    res.status(200).json({ success: true, message: "Section renamed", updated: result.modifiedCount });
  } catch (error) {
    next(error);
  }
};

// POST /instructor/lectures/:lectureId/video   (multipart, field "video", already type-checked)
exports.uploadLectureVideo = async (req, res, next) => {
  try {
    if (!req.file) throw new AppError("Choose a video to upload", 400);
    const lecture = await findOwnedLecture(req.user._id, req.params.lectureId);
    const old = lecture.videoFile;
    lecture.videoFile = req.file.filename;
    lecture.videoUrl = "";
    await lecture.save();
    if (old) removeVideoFile(old);
    res.status(200).json({ success: true, message: "Video uploaded", lecture });
  } catch (error) {
    if (req.file) removeVideoFile(req.file.filename);
    next(error);
  }
};

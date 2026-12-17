const Course = require("../models/course.model");
const Lecture = require("../models/lecture.model");
const Assignment = require("../models/assignment.model");
const Submission = require("../models/submission.model");
const CourseResource = require("../models/courseResource.model");
const AppError = require("../utils/AppError");
const { assertId } = require("../utils/helpers");
const { removeVideoFile } = require("../utils/videoUpload");
const { removeThumbnailFile } = require("../utils/thumbnailUpload");
const { removeStoredFile } = require("../utils/resourceUpload");

// Every instructor action on a course goes through here: the course must exist AND belong to this instructor.
// A course that belongs to someone else returns 404, so its existence is not revealed.
const findOwnedCourse = async (userId, courseId) => {
  assertId(courseId, "course id");
  const course = await Course.findOne({ _id: courseId, instructorId: userId });
  if (!course) throw new AppError("Course not found", 404);
  return course;
};

const ownedCourseIds = async (userId) => {
  const rows = await Course.find({ instructorId: userId }).select("_id").lean();
  return rows.map((r) => r._id);
};

// assignment must belong to one of this instructor's courses
const findOwnedAssignment = async (userId, assignmentId) => {
  assertId(assignmentId, "assignment id");
  const assignment = await Assignment.findById(assignmentId);
  if (!assignment) throw new AppError("Assignment not found", 404);
  const owned = await Course.exists({ _id: assignment.courseId, instructorId: userId });
  if (!owned) throw new AppError("Assignment not found", 404);
  return assignment;
};

// submission must belong to an assignment of this instructor's course
const findOwnedSubmission = async (userId, submissionId) => {
  assertId(submissionId, "submission id");
  const submission = await Submission.findById(submissionId);
  if (!submission) throw new AppError("Submission not found", 404);
  const assignment = await findOwnedAssignment(userId, submission.assignmentId);
  return { submission, assignment };
};

// removes every file stored for a course (lecture videos, thumbnail, resources) before its records are deleted
const deleteCourseFiles = async (course) => {
  const lectures = await Lecture.find({ courseId: course._id }).select("videoFile").lean();
  lectures.forEach((l) => removeVideoFile(l.videoFile));
  removeThumbnailFile(course.thumbnail);
  const resources = await CourseResource.find({ courseId: course._id }).select("storedName").lean();
  resources.forEach((r) => removeStoredFile(r.storedName));
};

// Lecture ordering: sections are derived from lectures, ordered by their first lecture.
const groupSections = (lectures) => {
  const sections = [];
  const byName = new Map();
  for (const l of lectures) {
    const name = l.section || "General";
    if (!byName.has(name)) {
      const section = { title: name, lectures: [] };
      byName.set(name, section);
      sections.push(section);
    }
    byName.get(name).lectures.push(l);
  }
  return sections;
};

module.exports = {
  findOwnedCourse, ownedCourseIds, findOwnedAssignment, findOwnedSubmission, deleteCourseFiles, groupSections,
};

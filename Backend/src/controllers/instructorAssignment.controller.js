const Assignment = require("../models/assignment.model");
const Submission = require("../models/submission.model");
const AppError = require("../utils/AppError");
const { pick } = require("../utils/helpers");
const { notifyUser } = require("../services/notification.service");
const { findOwnedCourse, ownedCourseIds, findOwnedAssignment, findOwnedSubmission } = require("../services/instructor.service");

const parseDue = (v) => {
  const d = new Date(v);
  if (!v || Number.isNaN(d.getTime())) throw new AppError("A valid dueDate is required", 400);
  return d;
};

// GET /instructor/assignments?courseId=
exports.listAssignments = async (req, res, next) => {
  try {
    const { courseId } = req.validatedQuery;
    const courseIds = courseId ? [(await findOwnedCourse(req.user._id, courseId))._id] : await ownedCourseIds(req.user._id);

    const assignments = await Assignment.find({ courseId: { $in: courseIds } })
      .sort({ dueDate: -1 })
      .populate("courseId", "title")
      .lean();
    const subs = assignments.length
      ? await Submission.find({ assignmentId: { $in: assignments.map((a) => a._id) } }).select("assignmentId status").lean()
      : [];
    const count = new Map();
    for (const s of subs) {
      const k = String(s.assignmentId);
      const row = count.get(k) || { submissions: 0, graded: 0 };
      row.submissions += 1;
      if (s.status === "graded") row.graded += 1;
      count.set(k, row);
    }

    res.status(200).json({
      success: true,
      count: assignments.length,
      assignments: assignments.map((a) => ({
        ...a,
        course: a.courseId ? { id: a.courseId._id, title: a.courseId.title } : null,
        courseId: a.courseId?._id,
        submissions: count.get(String(a._id))?.submissions || 0,
        graded: count.get(String(a._id))?.graded || 0,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// POST /instructor/courses/:courseId/assignments
exports.createAssignment = async (req, res, next) => {
  try {
    const course = await findOwnedCourse(req.user._id, req.params.courseId);
    const data = pick(req.body, ["title", "description", "maxScore"]);
    const assignment = await Assignment.create({
      ...data, courseId: course._id, dueDate: parseDue(req.body.dueDate), createdBy: req.user._id,
    });
    res.status(201).json({ success: true, message: "Assignment created", assignment });
  } catch (error) {
    next(error);
  }
};

// PUT /instructor/assignments/:assignmentId
exports.updateAssignment = async (req, res, next) => {
  try {
    const a = await findOwnedAssignment(req.user._id, req.params.assignmentId);
    a.set(pick(req.body, ["title", "description", "maxScore"]));
    if (req.body.dueDate !== undefined) a.dueDate = parseDue(req.body.dueDate);
    await a.save();
    res.status(200).json({ success: true, message: "Assignment updated", assignment: a });
  } catch (error) {
    next(error);
  }
};

// DELETE /instructor/assignments/:assignmentId
exports.deleteAssignment = async (req, res, next) => {
  try {
    const a = await findOwnedAssignment(req.user._id, req.params.assignmentId);
    await Submission.deleteMany({ assignmentId: a._id });
    await a.deleteOne();
    res.status(200).json({ success: true, message: "Assignment deleted" });
  } catch (error) {
    next(error);
  }
};

// GET /instructor/assignments/:assignmentId/submissions
exports.listSubmissions = async (req, res, next) => {
  try {
    const a = await findOwnedAssignment(req.user._id, req.params.assignmentId);
    const subs = await Submission.find({ assignmentId: a._id })
      .sort({ submittedAt: -1 })
      .populate("studentId", "firstname lastname usermail")
      .lean();
    res.status(200).json({
      success: true,
      assignment: { id: a._id, title: a.title, maxScore: a.maxScore, dueDate: a.dueDate, description: a.description || "" },
      count: subs.length,
      submissions: subs.map((s) => ({
        id: s._id,
        status: s.status,
        content: s.content || "",
        fileUrl: s.fileUrl || "",
        submittedAt: s.submittedAt,
        grade: s.grade ?? null,
        feedback: s.feedback || "",
        student: s.studentId
          ? { id: s.studentId._id, name: `${s.studentId.firstname} ${s.studentId.lastname}`, email: s.studentId.usermail }
          : null,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// PUT /instructor/submissions/:submissionId/grade   body: { grade, feedback? }
exports.gradeSubmission = async (req, res, next) => {
  try {
    const { submission, assignment } = await findOwnedSubmission(req.user._id, req.params.submissionId);
    const { grade, feedback } = req.body;
    if (grade > assignment.maxScore) throw new AppError(`grade cannot exceed ${assignment.maxScore}`, 400);

    submission.grade = grade;
    submission.feedback = feedback || "";
    submission.status = "graded";
    await submission.save();

    notifyUser(submission.studentId, {
      type: "assignment_graded",
      title: "Your assignment was graded",
      message: `You scored ${grade} out of ${assignment.maxScore} on “${assignment.title}”.`,
      link: "/student/assignments",
    });
    res.status(200).json({ success: true, message: "Submission graded", submission });
  } catch (error) {
    next(error);
  }
};

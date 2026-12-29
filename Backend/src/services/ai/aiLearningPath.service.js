const mongoose = require("mongoose");
const EnrolledUser = require("../../models/enrolledUser.model");
const Lecture = require("../../models/lecture.model");
const StudyLog = require("../../models/studyLog.model");
const ExamAttempt = require("../../models/examAttempt.model");
const Submission = require("../../models/submission.model");
const Question = require("../../models/question.model");
const AiLearningPlan = require("../../models/aiLearningPlan.model");
const AppError = require("../../utils/AppError");
const { ACTIVE, recommendCourses } = require("../learning.service");
const { createChatCompletion } = require("./aiProvider.service");

const computeProgressPercent = (goals = []) => {
  if (!goals.length) return 0;
  const done = goals.filter((g) => g.completed).length;
  return Math.round((done / goals.length) * 100);
};

// Pure helper so weak-topic logic is testable without DB
const aggregateWeakTopicsFromAttempts = (attempts = [], topicByQuestionId = new Map()) => {
  const stats = new Map();
  for (const att of attempts) {
    for (const r of att.results || []) {
      const topic = topicByQuestionId.get(String(r.questionId)) || "General";
      const cur = stats.get(topic) || { topic, attempts: 0, wrong: 0, unanswered: 0, correct: 0 };
      cur.attempts += 1;
      if (r.outcome === "wrong") cur.wrong += 1;
      else if (r.outcome === "unanswered") cur.unanswered += 1;
      else if (r.outcome === "correct") cur.correct += 1;
      stats.set(topic, cur);
    }
  }

  return Array.from(stats.values())
    .filter((s) => s.attempts >= 1 && (s.wrong > 0 || s.unanswered > 0))
    .map((s) => ({
      ...s,
      accuracyPercent: s.attempts ? Math.round((s.correct / s.attempts) * 100) : 0,
    }))
    .sort((a, b) => a.accuracyPercent - b.accuracyPercent || b.wrong - a.wrong)
    .slice(0, 6);
};

const buildLearningProfile = async (userId) => {
  const uid = new mongoose.Types.ObjectId(userId);
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
  const dayCutoff = fourteenDaysAgo.toISOString().slice(0, 10);

  const [enrollments, studyLogs, attempts, submissions] = await Promise.all([
    EnrolledUser.find({ userId: uid, status: { $in: ACTIVE } })
      .populate("courseId", "title slug category level isPublished")
      .lean(),
    StudyLog.find({ userId: uid, day: { $gte: dayCutoff } }).lean(),
    ExamAttempt.find({ studentId: uid, status: "submitted" })
      .sort({ submittedAt: -1 })
      .limit(20)
      .select("examTitle percentage passed results submittedAt courseId")
      .lean(),
    Submission.find({ studentId: uid, status: "graded" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select("grade status feedback assignmentId")
      .lean(),
  ]);

  const validEnrollments = enrollments.filter((e) => e.courseId && e.courseId.isPublished !== false);
  const courseIds = validEnrollments.map((e) => e.courseId._id);

  const lectures = courseIds.length
    ? await Lecture.find({ courseId: { $in: courseIds } })
        .sort({ lectureOrder: 1 })
        .select("courseId title section lectureOrder")
        .lean()
    : [];

  const lecturesByCourse = new Map();
  for (const l of lectures) {
    const k = String(l.courseId);
    if (!lecturesByCourse.has(k)) lecturesByCourse.set(k, []);
    lecturesByCourse.get(k).push(l);
  }

  let totalCompletedLectures = 0;
  let totalLectures = 0;
  const courses = [];
  const nextLectures = [];

  for (const enr of validEnrollments) {
    const cid = String(enr.courseId._id);
    const list = lecturesByCourse.get(cid) || [];
    const doneSet = new Set((enr.completedLectures || []).map((c) => String(c.lectureId)));
    const doneCount = list.filter((l) => doneSet.has(String(l._id))).length;
    totalCompletedLectures += doneCount;
    totalLectures += list.length;

    const progressPercent = list.length ? Math.round((doneCount / list.length) * 100) : 0;
    const nextLec = list.find((l) => !doneSet.has(String(l._id))) || null;

    courses.push({
      courseId: cid,
      title: enr.courseId.title,
      slug: enr.courseId.slug,
      category: enr.courseId.category,
      level: enr.courseId.level,
      completedLectures: doneCount,
      totalLectures: list.length,
      progressPercent,
    });

    if (nextLec) {
      nextLectures.push({
        courseId: cid,
        courseTitle: enr.courseId.title,
        courseSlug: enr.courseId.slug,
        lectureId: String(nextLec._id),
        title: nextLec.title,
        section: nextLec.section || "General",
      });
    }
  }

  // Lookup topics for exam questions
  const qIds = [];
  for (const att of attempts) {
    for (const r of att.results || []) {
      if (r.questionId) qIds.push(r.questionId);
    }
  }
  const uniqueQIds = [...new Set(qIds.map(String))].map((id) => new mongoose.Types.ObjectId(id));
  const topicDocs = uniqueQIds.length
    ? await Question.find({ _id: { $in: uniqueQIds } }).select("_id topic").lean()
    : [];
  const topicMap = new Map(topicDocs.map((q) => [String(q._id), q.topic || "General"]));
  const weakTopics = aggregateWeakTopicsFromAttempts(attempts, topicMap);

  const studyMinutesLast14Days = studyLogs.reduce((sum, s) => sum + (s.minutes || 0), 0);
  const activeStudyDaysLast14 = new Set(studyLogs.filter((s) => (s.minutes || 0) > 0).map((s) => s.day)).size;

  const avgExamPercentage = attempts.length
    ? Math.round(attempts.reduce((sum, a) => sum + (Number(a.percentage) || 0), 0) / attempts.length)
    : null;

  const avgAssignmentGrade = submissions.length
    ? Math.round(submissions.reduce((sum, s) => sum + (Number(s.grade) || 0), 0) / submissions.length)
    : null;

  return {
    enrolledCount: courses.length,
    totalCompletedLectures,
    totalLectures,
    overallProgressPercent: totalLectures ? Math.round((totalCompletedLectures / totalLectures) * 100) : 0,
    courses,
    nextLectures: nextLectures.slice(0, 5),
    studyMinutesLast14Days,
    activeStudyDaysLast14,
    examAttemptsCount: attempts.length,
    avgExamPercentage,
    gradedAssignmentsCount: submissions.length,
    avgAssignmentGrade,
    weakTopics,
    hasSufficientData: courses.length > 0 || attempts.length > 0 || submissions.length > 0,
  };
};

const getLearningInsights = async (userId) => {
  const [profile, recommendations, savedPlan] = await Promise.all([
    buildLearningProfile(userId),
    recommendCourses(userId, 6),
    AiLearningPlan.findOne({ userId }).lean(),
  ]);

  const insights = [];
  if (!profile.hasSufficientData) {
    insights.push("Enroll in a course and start watching lectures to unlock personalized insights.");
  } else {
    if (profile.nextLectures.length > 0) {
      insights.push(`Your next suggested lesson is "${profile.nextLectures[0].title}" in ${profile.nextLectures[0].courseTitle}.`);
    }
    if (profile.weakTopics.length > 0) {
      insights.push(`Consider revising: ${profile.weakTopics.slice(0, 3).map((t) => `${t.topic} (${t.accuracyPercent}% accuracy)`).join(", ")}.`);
    }
    if (profile.activeStudyDaysLast14 >= 5) {
      insights.push(`Great consistency: you studied on ${profile.activeStudyDaysLast14} of the last 14 days (${profile.studyMinutesLast14Days} mins).`);
    } else if (profile.studyMinutesLast14Days > 0) {
      insights.push(`You logged ${profile.studyMinutesLast14Days} minutes over the last 14 days. Short daily sessions help build momentum.`);
    }
  }

  return {
    profile,
    weakTopics: profile.weakTopics,
    nextLectures: profile.nextLectures,
    insights,
    recommendations,
    plan: savedPlan,
  };
};

const generateLearningPlan = async (user, { weeklyHours = 5, goalNote = "", forceRegenerate = false } = {}) => {
  const profile = await buildLearningProfile(user._id);
  const existing = await AiLearningPlan.findOne({ userId: user._id }).lean();

  // Reuse cached plan when meaningful student data has not changed
  if (
    existing &&
    !forceRegenerate &&
    existing.dataSnapshot?.enrolledCount === profile.enrolledCount &&
    existing.dataSnapshot?.completedLectures === profile.totalCompletedLectures &&
    existing.dataSnapshot?.examAttemptsCount === profile.examAttemptsCount
  ) {
    return { plan: existing, cached: true, profile };
  }

  const promptContext = {
    weeklyHours,
    goalNote: goalNote || undefined,
    courses: profile.courses.slice(0, 8),
    nextLectures: profile.nextLectures,
    weakTopics: profile.weakTopics,
    studyMinutesLast14Days: profile.studyMinutesLast14Days,
    activeStudyDaysLast14: profile.activeStudyDaysLast14,
    avgExamPercentage: profile.avgExamPercentage,
    avgAssignmentGrade: profile.avgAssignmentGrade,
  };

  const aiRes = await createChatCompletion({
    userId: user._id,
    feature: "recommendation",
    temperature: 0.35,
    responseFormat: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: [
          "You are EduVerse AI learning coach.",
          "Generate a practical weekly personalized learning plan based ONLY on the student data JSON provided.",
          "Do NOT claim to predict academic success with certainty. Do NOT treat missing exam/assignment data as poor performance.",
          'Return ONLY valid JSON: { "summary": string, "recommendedTopics": string[], "revisionSuggestions": string[], "studySessions": string[], "goals": [{ "title": string, "description": string, "courseTitle": string, "estimatedMinutes": number, "priority": "high"|"medium"|"low" }] }.',
          "Create 3 to 5 achievable weekly goals.",
        ].join(" "),
      },
      {
        role: "user",
        content: JSON.stringify(promptContext),
      },
    ],
  });

  let parsed;
  try {
    parsed = JSON.parse(aiRes.content);
  } catch {
    throw new AppError("AI returned an invalid learning plan format. Please try again.", 502, "AI_INVALID_JSON");
  }

  const rawGoals = Array.isArray(parsed?.goals) ? parsed.goals.slice(0, 6) : [];
  const goals = rawGoals
    .filter((g) => g && typeof g.title === "string" && g.title.trim())
    .map((g) => ({
      title: g.title.trim().slice(0, 200),
      description: String(g.description || "").trim().slice(0, 500),
      courseTitle: String(g.courseTitle || "").trim(),
      estimatedMinutes: Math.min(600, Math.max(5, Math.round(Number(g.estimatedMinutes) || 30))),
      priority: ["high", "medium", "low"].includes(g.priority) ? g.priority : "medium",
      completed: false,
      completedAt: null,
    }));

  const plan = await AiLearningPlan.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        weeklyHours,
        goalNote: goalNote.trim().slice(0, 400),
        summary: String(parsed?.summary || "").trim().slice(0, 1500),
        recommendedTopics: Array.isArray(parsed?.recommendedTopics)
          ? parsed.recommendedTopics.map(String).slice(0, 8)
          : [],
        revisionSuggestions: Array.isArray(parsed?.revisionSuggestions)
          ? parsed.revisionSuggestions.map(String).slice(0, 6)
          : [],
        studySessions: Array.isArray(parsed?.studySessions)
          ? parsed.studySessions.map(String).slice(0, 7)
          : [],
        goals,
        progressPercent: computeProgressPercent(goals),
        dataSnapshot: {
          enrolledCount: profile.enrolledCount,
          completedLectures: profile.totalCompletedLectures,
          examAttemptsCount: profile.examAttemptsCount,
        },
        generatedAt: new Date(),
        model: aiRes.model,
      },
    },
    { upsert: true, new: true }
  ).lean();

  return { plan, cached: false, profile, usage: aiRes.usage };
};

const updatePlanGoal = async (userId, goalId, completed) => {
  if (!mongoose.Types.ObjectId.isValid(goalId)) {
    throw new AppError("Invalid goal ID", 400, "INVALID_ID");
  }
  const plan = await AiLearningPlan.findOne({ userId });
  if (!plan) throw new AppError("Learning plan not found", 404, "PLAN_NOT_FOUND");
  const goal = plan.goals.id(goalId);
  if (!goal) throw new AppError("Goal not found in your learning plan", 404, "GOAL_NOT_FOUND");

  goal.completed = Boolean(completed);
  goal.completedAt = goal.completed ? new Date() : null;
  plan.progressPercent = computeProgressPercent(plan.goals);
  await plan.save();
  return { plan: plan.toObject() };
};

module.exports = {
  aggregateWeakTopicsFromAttempts,
  computeProgressPercent,
  buildLearningProfile,
  getLearningInsights,
  generateLearningPlan,
  updatePlanGoal,
};

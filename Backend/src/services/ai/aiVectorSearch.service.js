const mongoose = require("mongoose");
const AiDocumentChunk = require("../../models/aiDocumentChunk.model");
const Course = require("../../models/course.model");
const AppError = require("../../utils/AppError");
const { isEnrolled } = require("../learning.service");
const { createEmbedding } = require("./aiProvider.service");

// Pure cosine similarity for application-side retrieval (Phase 3).
// Swap retrieveRelevantChunks implementation to MongoDB Atlas $vectorSearch later without changing callers.
const cosineSimilarity = (a, b) => {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i];
    const y = b[i];
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
};

const assertCourseAccess = async (user, courseId) => {
  if (!mongoose.Types.ObjectId.isValid(courseId)) {
    throw new AppError("Invalid course ID", 400, "INVALID_ID");
  }
  const course = await Course.findById(courseId).select("title instructorId isPublished").lean();
  if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");

  const isAdmin = user?.role === "admin";
  const isOwner = user?.role === "instructor" && String(course.instructorId) === String(user._id);
  if (isAdmin || isOwner) return course;

  if (!course.isPublished) {
    throw new AppError("You do not have access to this course.", 403, "FORBIDDEN");
  }
  const enrolled = await isEnrolled(user._id, courseId);
  if (!enrolled) {
    throw new AppError("You must be enrolled in this course to search its materials.", 403, "NOT_ENROLLED");
  }
  return course;
};

const rankChunks = (chunks, queryVector, { topK = 5, minScore = 0.2 } = {}) => {
  return chunks
    .map((chunk) => ({
      chunk,
      score: cosineSimilarity(queryVector, chunk.embedding),
    }))
    .filter((entry) => entry.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(({ chunk, score }) => ({
      documentId: String(chunk.documentId),
      courseId: String(chunk.courseId),
      lectureId: chunk.lectureId ? String(chunk.lectureId) : "",
      resourceId: chunk.resourceId ? String(chunk.resourceId) : "",
      chunkIndex: chunk.chunkIndex,
      pageNumber: chunk.pageNumber ?? null,
      courseName: chunk.metadata?.courseName || "",
      lectureName: chunk.metadata?.lectureName || "",
      documentName: chunk.metadata?.documentName || "",
      sourceType: chunk.metadata?.sourceType || "resource",
      score: Math.round(score * 1000) / 1000,
      content: chunk.content,
      snippet: chunk.content.length > 220 ? `${chunk.content.slice(0, 220)}…` : chunk.content,
    }));
};

const retrieveRelevantChunks = async ({
  user,
  courseId,
  query,
  topK = 5,
  minScore = 0.2,
}) => {
  await assertCourseAccess(user, courseId);

  const chunks = await AiDocumentChunk.find({ courseId })
    .select("documentId courseId lectureId resourceId chunkIndex pageNumber content embedding metadata")
    .lean();

  if (!chunks.length) {
    return [];
  }

  const emb = await createEmbedding({
    userId: user._id,
    feature: "embedding",
    input: query.trim(),
  });
  const queryVector = emb.vectors?.[0] || [];
  if (!queryVector.length) return [];

  return rankChunks(chunks, queryVector, { topK, minScore });
};

module.exports = {
  cosineSimilarity,
  rankChunks,
  retrieveRelevantChunks,
  assertCourseAccess,
};

const asyncHandler = require("../middlewares/asyncHandler");
const aiRag = require("../services/ai/aiRag.service");
const { retrieveRelevantChunks } = require("../services/ai/aiVectorSearch.service");

exports.processDocument = asyncHandler(async (req, res) => {
  const { sourceType, resourceId, lectureId } = req.body;
  const result =
    sourceType === "lecture_notes"
      ? await aiRag.processLectureNotesDocument(req.user, lectureId)
      : await aiRag.processResourceDocument(req.user, resourceId);

  res.status(result.skipped ? 200 : 201).json({
    success: true,
    ...result,
  });
});

exports.listCourseDocuments = asyncHandler(async (req, res) => {
  const documents = await aiRag.listCourseDocuments(req.user, req.params.courseId);
  res.status(200).json({ success: true, documents });
});

exports.retryDocument = asyncHandler(async (req, res) => {
  const result = await aiRag.retryDocument(req.user, req.params.documentId);
  res.status(200).json({ success: true, ...result });
});

exports.deleteDocument = asyncHandler(async (req, res) => {
  const result = await aiRag.deleteDocument(req.user, req.params.documentId);
  res.status(200).json({ success: true, ...result });
});

exports.search = asyncHandler(async (req, res) => {
  const { courseId, query, topK, minScore } = req.body;
  const results = await retrieveRelevantChunks({
    user: req.user,
    courseId,
    query,
    topK,
    minScore,
  });

  res.status(200).json({
    success: true,
    results,
    count: results.length,
  });
});

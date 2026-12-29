const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const pdfParse = require("pdf-parse");

const AiDocument = require("../../models/aiDocument.model");
const AiDocumentChunk = require("../../models/aiDocumentChunk.model");
const Course = require("../../models/course.model");
const CourseResource = require("../../models/courseResource.model");
const Lecture = require("../../models/lecture.model");
const AppError = require("../../utils/AppError");
const { isEnrolled } = require("../learning.service");
const { createEmbedding } = require("./aiProvider.service");

const RESOURCES_DIR = path.join(__dirname, "../../../private-uploads/resources");
const EMBEDDING_BATCH_SIZE = 20;

const cleanText = (raw = "") =>
  String(raw)
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const chunkText = (text, { chunkSize = 1000, overlap = 150 } = {}) => {
  const cleaned = cleanText(text);
  if (!cleaned) return [];
  const chunks = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + chunkSize, cleaned.length);
    if (end < cleaned.length) {
      const lastBreak = Math.max(cleaned.lastIndexOf("\n", end), cleaned.lastIndexOf(". ", end));
      if (lastBreak > start + Math.floor(chunkSize * 0.5)) {
        end = lastBreak + 1;
      }
    }
    const piece = cleaned.slice(start, end).trim();
    if (piece.length > 0) chunks.push(piece);
    if (end >= cleaned.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
};

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

const assertCanManageCourse = async (user, courseId) => {
  if (!mongoose.Types.ObjectId.isValid(courseId)) {
    throw new AppError("Invalid course ID", 400, "INVALID_ID");
  }
  const course = await Course.findById(courseId).select("title instructorId isPublished").lean();
  if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
  if (user.role === "admin") return course;
  if (user.role === "instructor" && String(course.instructorId) === String(user._id)) {
    return course;
  }
  throw new AppError("You do not have permission to manage AI documents for this course.", 403, "FORBIDDEN");
};

const extractResourceText = async (resource) => {
  const ext = path.extname(resource.storedName || resource.fileName || "").toLowerCase();
  if (ext !== ".pdf" && ext !== ".txt") {
    throw new AppError("Only PDF and plain text (.txt) course resources can be indexed right now.", 400, "UNSUPPORTED_FILE_TYPE");
  }
  const safePath = path.join(RESOURCES_DIR, path.basename(resource.storedName));
  let fileBuffer;
  try {
    fileBuffer = await fs.promises.readFile(safePath);
  } catch {
    throw new AppError("Resource file could not be read from storage. Please re-upload it.", 404, "RESOURCE_FILE_MISSING");
  }

  if (ext === ".txt") {
    return { text: cleanText(fileBuffer.toString("utf8")), pageCount: null };
  }

  const parsed = await pdfParse(fileBuffer);
  return {
    text: cleanText(parsed.text || ""),
    pageCount: parsed.numpages || null,
  };
};

const embedAndStoreChunks = async ({ userId, doc, text, metadata }) => {
  const pieces = chunkText(text);
  if (!pieces.length) {
    throw new AppError("No readable text content found in this document.", 400, "EMPTY_DOCUMENT");
  }

  await AiDocumentChunk.deleteMany({ documentId: doc._id });

  const allChunkDocs = [];
  for (let i = 0; i < pieces.length; i += EMBEDDING_BATCH_SIZE) {
    const batch = pieces.slice(i, i + EMBEDDING_BATCH_SIZE);
    const embRes = await createEmbedding({
      userId,
      feature: "document",
      input: batch,
    });

    batch.forEach((content, j) => {
      allChunkDocs.push({
        documentId: doc._id,
        courseId: doc.courseId,
        lectureId: doc.lectureId || null,
        resourceId: doc.resourceId || null,
        chunkIndex: i + j,
        content,
        pageNumber: null,
        embedding: embRes.vectors[j],
        metadata,
      });
    });
  }

  await AiDocumentChunk.insertMany(allChunkDocs);
  return allChunkDocs.length;
};

const processResourceDocument = async (user, resourceId) => {
  if (!mongoose.Types.ObjectId.isValid(resourceId)) {
    throw new AppError("Invalid resource ID", 400, "INVALID_ID");
  }
  const resource = await CourseResource.findById(resourceId).lean();
  if (!resource) throw new AppError("Course resource not found", 404, "RESOURCE_NOT_FOUND");
  const course = await assertCanManageCourse(user, resource.courseId);

  const { text, pageCount } = await extractResourceText(resource);
  const hash = sha256(text);

  let doc = await AiDocument.findOne({
    courseId: course._id,
    sourceType: "resource",
    resourceId: resource._id,
    lectureId: null,
  });

  if (doc && doc.status === "completed" && doc.contentHash === hash) {
    return { document: doc.toObject(), skipped: true };
  }

  if (!doc) {
    doc = await AiDocument.create({
      courseId: course._id,
      resourceId: resource._id,
      lectureId: null,
      sourceType: "resource",
      title: resource.title || resource.fileName,
      mimeType: resource.mimeType,
      contentHash: hash,
      status: "processing",
      pageCount,
      uploadedBy: user._id,
    });
  } else {
    doc.status = "processing";
    doc.errorMessage = "";
    doc.contentHash = hash;
    doc.pageCount = pageCount;
    await doc.save();
  }

  try {
    const chunkCount = await embedAndStoreChunks({
      userId: user._id,
      doc,
      text,
      metadata: {
        courseName: course.title,
        lectureName: "",
        documentName: resource.title || resource.fileName,
        sourceType: "resource",
      },
    });
    doc.status = "completed";
    doc.chunkCount = chunkCount;
    doc.processedAt = new Date();
    await doc.save();
    return { document: doc.toObject(), skipped: false };
  } catch (err) {
    doc.status = "failed";
    doc.errorMessage = err.message || "Failed to process document.";
    await doc.save();
    throw err;
  }
};

const processLectureNotesDocument = async (user, lectureId) => {
  if (!mongoose.Types.ObjectId.isValid(lectureId)) {
    throw new AppError("Invalid lecture ID", 400, "INVALID_ID");
  }
  const lecture = await Lecture.findById(lectureId).lean();
  if (!lecture) throw new AppError("Lecture not found", 404, "LECTURE_NOT_FOUND");
  const course = await assertCanManageCourse(user, lecture.courseId);

  const text = cleanText(lecture.notes || "");
  if (!text) {
    throw new AppError("This lecture has no notes to index.", 400, "EMPTY_DOCUMENT");
  }
  const hash = sha256(text);

  let doc = await AiDocument.findOne({
    courseId: course._id,
    sourceType: "lecture_notes",
    lectureId: lecture._id,
    resourceId: null,
  });

  if (doc && doc.status === "completed" && doc.contentHash === hash) {
    return { document: doc.toObject(), skipped: true };
  }

  if (!doc) {
    doc = await AiDocument.create({
      courseId: course._id,
      lectureId: lecture._id,
      resourceId: null,
      sourceType: "lecture_notes",
      title: `${lecture.title} — Lecture Notes`,
      mimeType: "text/plain",
      contentHash: hash,
      status: "processing",
      uploadedBy: user._id,
    });
  } else {
    doc.status = "processing";
    doc.errorMessage = "";
    doc.contentHash = hash;
    await doc.save();
  }

  try {
    const chunkCount = await embedAndStoreChunks({
      userId: user._id,
      doc,
      text,
      metadata: {
        courseName: course.title,
        lectureName: lecture.title,
        documentName: `${lecture.title} Notes`,
        sourceType: "lecture_notes",
      },
    });
    doc.status = "completed";
    doc.chunkCount = chunkCount;
    doc.processedAt = new Date();
    await doc.save();
    return { document: doc.toObject(), skipped: false };
  } catch (err) {
    doc.status = "failed";
    doc.errorMessage = err.message || "Failed to index lecture notes.";
    await doc.save();
    throw err;
  }
};

const listCourseDocuments = async (user, courseId) => {
  if (!mongoose.Types.ObjectId.isValid(courseId)) {
    throw new AppError("Invalid course ID", 400, "INVALID_ID");
  }
  const course = await Course.findById(courseId).select("title instructorId isPublished").lean();
  if (!course) throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");

  const isManager =
    user.role === "admin" ||
    (user.role === "instructor" && String(course.instructorId) === String(user._id));

  if (!isManager) {
    const enrolled = await isEnrolled(user._id, courseId);
    if (!enrolled) {
      throw new AppError("You are not enrolled in this course.", 403, "NOT_ENROLLED");
    }
    return AiDocument.find({ courseId, status: "completed" })
      .select("title sourceType lectureId resourceId status chunkCount pageCount processedAt")
      .sort({ updatedAt: -1 })
      .lean();
  }

  return AiDocument.find({ courseId }).sort({ updatedAt: -1 }).lean();
};

const retryDocument = async (user, documentId) => {
  if (!mongoose.Types.ObjectId.isValid(documentId)) {
    throw new AppError("Invalid document ID", 400, "INVALID_ID");
  }
  const doc = await AiDocument.findById(documentId).lean();
  if (!doc) throw new AppError("AI document not found", 404, "DOCUMENT_NOT_FOUND");
  await assertCanManageCourse(user, doc.courseId);

  if (doc.sourceType === "resource" && doc.resourceId) {
    return processResourceDocument(user, doc.resourceId);
  }
  if (doc.sourceType === "lecture_notes" && doc.lectureId) {
    return processLectureNotesDocument(user, doc.lectureId);
  }
  throw new AppError("Document source cannot be retried.", 400, "INVALID_SOURCE");
};

const deleteDocument = async (user, documentId) => {
  if (!mongoose.Types.ObjectId.isValid(documentId)) {
    throw new AppError("Invalid document ID", 400, "INVALID_ID");
  }
  const doc = await AiDocument.findById(documentId).lean();
  if (!doc) throw new AppError("AI document not found", 404, "DOCUMENT_NOT_FOUND");
  await assertCanManageCourse(user, doc.courseId);

  await Promise.all([
    AiDocumentChunk.deleteMany({ documentId: doc._id }),
    AiDocument.deleteOne({ _id: doc._id }),
  ]);
  return { deletedId: documentId };
};

module.exports = {
  cleanText,
  chunkText,
  processResourceDocument,
  processLectureNotesDocument,
  listCourseDocuments,
  retryDocument,
  deleteDocument,
};

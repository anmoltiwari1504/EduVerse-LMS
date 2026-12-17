const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");
const AppError = require("./AppError");

// Lecture videos are private: they are never served statically.
// Students get a short-lived signed URL (see utils/mediaToken.js) to stream them.
const VIDEO_DIR = path.join(__dirname, "../../private-uploads/videos");
fs.mkdirSync(VIDEO_DIR, { recursive: true });

const MAX_BYTES = 300 * 1024 * 1024; // 300 MB
const EXT_BY_TYPE = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/ogg": ".ogv",
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, VIDEO_DIR),
  filename: (req, file, cb) => cb(null, `${crypto.randomBytes(24).toString("hex")}${EXT_BY_TYPE[file.mimetype] || ".bin"}`),
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!EXT_BY_TYPE[file.mimetype]) return cb(new AppError("Only MP4, WEBM, MOV or OGG videos are allowed", 400));
    cb(null, true);
  },
});

const videoUpload = (req, res, next) =>
  upload.single("video")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") return next(new AppError("Video must be 300 MB or smaller", 400));
    return next(err instanceof AppError ? err : new AppError(err.message || "Upload failed", 400));
  });

// Magic numbers: the file header must match the container it claims to be.
const isVideoHeader = (h, ext) => {
  if (ext === ".mp4" || ext === ".mov") {
    const box = h.length >= 8 ? h.subarray(4, 8).toString("ascii") : "";
    return ["ftyp", "moov", "mdat", "wide", "free", "skip"].includes(box);
  }
  if (ext === ".webm") return h.length >= 4 && h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3;
  if (ext === ".ogv") return h.length >= 4 && h.subarray(0, 4).toString("ascii") === "OggS";
  return false;
};

// runs after videoUpload; deletes the stored file and rejects it when the content is not a real video
const verifyVideoContent = async (req, res, next) => {
  if (!req.file) return next();
  const ext = path.extname(req.file.filename).toLowerCase();
  let head = Buffer.alloc(0);
  try {
    const handle = await fs.promises.open(req.file.path, "r");
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(16), 0, 16, 0);
    await handle.close();
    head = buffer.subarray(0, bytesRead);
  } catch {
    head = Buffer.alloc(0);
  }
  if (!isVideoHeader(head, ext)) {
    fs.promises.unlink(req.file.path).catch(() => {});
    return next(new AppError("The file is not a valid video", 400));
  }
  next();
};

const removeVideoFile = (storedName) => {
  if (!storedName) return;
  fs.promises.unlink(path.join(VIDEO_DIR, path.basename(storedName))).catch(() => {});
};

module.exports = { videoUpload, verifyVideoContent, removeVideoFile, VIDEO_DIR, MAX_BYTES };

const path = require("path");
const multer = require("multer");
const UploadedImage = require("../models/uploadedImage.model");
const AppError = require("./AppError");
const logger = require("./logger");

const EXT_BY_TYPE = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };

// Magic-number checks: the first bytes of the file must match the image type it claims to be.
const SIGNATURES = {
  "image/jpeg": (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/gif": (b) => b.length >= 6 && ["GIF87a", "GIF89a"].includes(b.subarray(0, 6).toString("ascii")),
  "image/webp": (b) => b.length >= 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
};

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

// multer middleware that keeps the upload in memory and turns multer errors into the app's JSON error shape
const memoryUpload = (field, tooLargeMessage) => {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES, files: 1 },
    fileFilter: (req, file, cb) => {
      if (!EXT_BY_TYPE[file.mimetype]) return cb(new AppError("Only JPG, PNG, WEBP or GIF images are allowed", 400));
      cb(null, true);
    },
  });
  return (req, res, next) =>
    upload.single(field)(req, res, (err) => {
      if (!err) return next();
      if (err.code === "LIMIT_FILE_SIZE") return next(new AppError(tooLargeMessage, 400));
      return next(err instanceof AppError ? err : new AppError(err.message || "Upload failed", 400));
    });
};

// Checks the real content, then stores the image in MongoDB. Sets req.file.filename so controllers can build
// the same /uploads/<kind>/<filename> path as before.
const persistImage = (kind, prefixOf) => async (req, res, next) => {
  if (!req.file) return next();
  const check = SIGNATURES[req.file.mimetype];
  if (!check || !check(req.file.buffer || Buffer.alloc(0))) {
    return next(new AppError("The file is not a valid JPG, PNG, WEBP or GIF image", 400));
  }
  try {
    const filename = `${prefixOf(req)}-${Date.now()}${EXT_BY_TYPE[req.file.mimetype]}`;
    await UploadedImage.create({
      kind,
      filename,
      mimeType: req.file.mimetype,
      size: req.file.size,
      data: req.file.buffer,
    });
    req.file.filename = filename;
    req.file.buffer = undefined; // free the memory, the image now lives in the database
    next();
  } catch (err) {
    logger.error({ kind, err: err.message }, "Could not store uploaded image");
    next(new AppError("Could not save the image. Please try again.", 500));
  }
};

// deletes the stored image behind a saved /uploads/<kind>/<filename> path (fire and forget)
const removeImage = (kind, url) => {
  const prefix = `/uploads/${kind}/`;
  if (!url || typeof url !== "string" || !url.startsWith(prefix)) return;
  UploadedImage.deleteOne({ kind, filename: path.basename(url) }).catch(() => {});
};

// GET /uploads/<kind>/:filename. Falls through to the next handler (static files) when not stored in MongoDB.
const serveImage = (kind) => async (req, res, next) => {
  try {
    const img = await UploadedImage.findOne({ kind, filename: path.basename(req.params.filename) });
    if (!img) return next();
    res.set({
      "Content-Type": img.mimeType,
      "Content-Length": String(img.data.length),
      "X-Content-Type-Options": "nosniff",
      // filenames contain a timestamp and are never reused, so they can be cached for a long time
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    res.send(img.data);
  } catch (err) {
    next(err);
  }
};

module.exports = { EXT_BY_TYPE, SIGNATURES, memoryUpload, persistImage, removeImage, serveImage };
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const AppError = require("./AppError");
const { SIGNATURES, EXT_BY_TYPE } = require("./avatarUpload");

// Course thumbnails are public images (like avatars), stored under uploads/thumbnails.
const THUMB_DIR = path.join(__dirname, "../../uploads/thumbnails");
fs.mkdirSync(THUMB_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, THUMB_DIR),
  filename: (req, file, cb) => {
    const ext = EXT_BY_TYPE[file.mimetype] || path.extname(file.originalname).toLowerCase();
    cb(null, `${req.params.courseId}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!EXT_BY_TYPE[file.mimetype]) return cb(new AppError("Only JPG, PNG, WEBP or GIF images are allowed", 400));
    cb(null, true);
  },
});

const thumbnailUpload = (req, res, next) =>
  upload.single("thumbnail")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") return next(new AppError("Thumbnail must be 2 MB or smaller", 400));
    return next(err instanceof AppError ? err : new AppError(err.message || "Upload failed", 400));
  });

const verifyThumbnailContent = async (req, res, next) => {
  if (!req.file) return next();
  const check = SIGNATURES[req.file.mimetype];
  let head = Buffer.alloc(0);
  try {
    const handle = await fs.promises.open(req.file.path, "r");
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(16), 0, 16, 0);
    await handle.close();
    head = buffer.subarray(0, bytesRead);
  } catch {
    head = Buffer.alloc(0);
  }
  if (!check || !check(head)) {
    fs.promises.unlink(req.file.path).catch(() => {});
    return next(new AppError("The file is not a valid JPG, PNG, WEBP or GIF image", 400));
  }
  next();
};

const removeThumbnailFile = (url) => {
  if (!url || !url.startsWith("/uploads/thumbnails/")) return;
  fs.promises.unlink(path.join(THUMB_DIR, path.basename(url))).catch(() => {});
};

module.exports = { thumbnailUpload, verifyThumbnailContent, removeThumbnailFile, THUMB_DIR };

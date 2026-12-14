const path = require("path");
const fs = require("fs");
const multer = require("multer");
const AppError = require("./AppError");

const AVATAR_DIR = path.join(__dirname, "../../uploads/avatars");
fs.mkdirSync(AVATAR_DIR, { recursive: true });

const EXT_BY_TYPE = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, AVATAR_DIR),
  filename: (req, file, cb) => {
    const ext = EXT_BY_TYPE[file.mimetype] || path.extname(file.originalname).toLowerCase();
    cb(null, `${req.user._id}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (req, file, cb) => {
    if (!EXT_BY_TYPE[file.mimetype]) {
      return cb(new AppError("Only JPG, PNG, WEBP or GIF images are allowed", 400));
    }
    cb(null, true);
  },
});

// turns multer errors (e.g. file too large) into the app's normal JSON error shape
const avatarUpload = (req, res, next) =>
  upload.single("avatar")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") return next(new AppError("Image must be 2 MB or smaller", 400));
    return next(err instanceof AppError ? err : new AppError(err.message || "Upload failed", 400));
  });

const removeAvatarFile = (avatarUrl) => {
  if (!avatarUrl || !avatarUrl.startsWith("/uploads/avatars/")) return;
  const file = path.join(AVATAR_DIR, path.basename(avatarUrl));
  fs.promises.unlink(file).catch(() => {});
};

module.exports = { avatarUpload, removeAvatarFile, AVATAR_DIR };

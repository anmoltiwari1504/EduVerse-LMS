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

// Magic-number checks: the first bytes of the file must match the image type it claims to be.
const SIGNATURES = {
  "image/jpeg": (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/gif": (b) => b.length >= 6 && ["GIF87a", "GIF89a"].includes(b.subarray(0, 6).toString("ascii")),
  "image/webp": (b) => b.length >= 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
};

// runs after avatarUpload; deletes the stored file and rejects it when the content is not really an image
const verifyAvatarContent = async (req, res, next) => {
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

const removeAvatarFile = (avatarUrl) => {
  if (!avatarUrl || !avatarUrl.startsWith("/uploads/avatars/")) return;
  const file = path.join(AVATAR_DIR, path.basename(avatarUrl));
  fs.promises.unlink(file).catch(() => {});
};

module.exports = { avatarUpload, verifyAvatarContent, removeAvatarFile, AVATAR_DIR, SIGNATURES, EXT_BY_TYPE };

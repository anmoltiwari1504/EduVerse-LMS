const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");
const AppError = require("./AppError");

// private storage: not inside the public /uploads folder
const PRIVATE_DIR = path.join(__dirname, "../../private-uploads/resources");
fs.mkdirSync(PRIVATE_DIR, { recursive: true });

const MAX_BYTES = 25 * 1024 * 1024;
const ALLOWED = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".zip": "application/zip",
  ".txt": "text/plain",
};

const storage = multer.diskStorage({
  destination: PRIVATE_DIR,
  // random name; the original name is stored in the database only
  filename: (req, file, cb) => cb(null, crypto.randomBytes(24).toString("hex") + path.extname(file.originalname).toLowerCase()),
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED[ext]) return cb(new AppError(`File type not allowed. Use: ${Object.keys(ALLOWED).join(", ")}`, 400));
    cb(null, true);
  },
});

const resourceUpload = (req, res, next) =>
  upload.single("file")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") return next(new AppError("File must be 25 MB or smaller", 400));
    if (err.code === "LIMIT_UNEXPECTED_FILE") return next(new AppError("Upload one file at a time", 400));
    return next(err instanceof AppError ? err : new AppError(err.message || "Upload failed", 400));
  });

// Office files and .zip are ZIP containers; PDF has a %PDF header; .txt must not contain binary (NUL) bytes
const isZip = (h) => h.length >= 4 && h[0] === 0x50 && h[1] === 0x4b && h[2] === 0x03 && h[3] === 0x04;
const SIGNATURE = {
  ".pdf": (h) => h.subarray(0, 5).toString("ascii") === "%PDF-",
  ".docx": isZip,
  ".pptx": isZip,
  ".xlsx": isZip,
  ".zip": isZip,
  ".txt": (h) => !h.includes(0),
};

// checks the real content matches the extension; deletes the file when it does not
const verifyResourceContent = async (req, res, next) => {
  if (!req.file) return next();
  const ext = path.extname(req.file.filename).toLowerCase();
  let head = Buffer.alloc(0);
  try {
    const handle = await fs.promises.open(req.file.path, "r");
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(4096), 0, 4096, 0);
    await handle.close();
    head = buffer.subarray(0, bytesRead);
  } catch {
    head = Buffer.alloc(0);
  }
  if (!SIGNATURE[ext] || !SIGNATURE[ext](head)) {
    fs.promises.unlink(req.file.path).catch(() => {});
    return next(new AppError("The file content does not match its extension", 400));
  }
  next();
};

const removeStoredFile = (storedName) => {
  if (!storedName) return;
  fs.promises.unlink(path.join(PRIVATE_DIR, path.basename(storedName))).catch(() => {});
};

module.exports = { resourceUpload, verifyResourceContent, removeStoredFile, PRIVATE_DIR, MAX_BYTES };

const express = require("express");
const fs = require("fs");
const path = require("path");
const router = express.Router();
const Lecture = require("../models/lecture.model");
const AppError = require("../utils/AppError");
const { verifyLectureVideo } = require("../utils/mediaToken");
const { VIDEO_DIR } = require("../utils/videoUpload");

// GET /api/v1/media/lectures/:token
// Streams an uploaded lecture video. The token is short-lived and issued only to students enrolled in the
// course (or to the instructor who owns it, or for a free preview). express sendFile handles Range requests.
router.get("/lectures/:token", async (req, res, next) => {
  try {
    const lectureId = verifyLectureVideo(req.params.token);
    if (!lectureId) throw new AppError("This video link has expired. Reload the page to continue.", 401);

    const lecture = await Lecture.findById(lectureId).select("videoFile").lean();
    if (!lecture?.videoFile) throw new AppError("Video not found", 404);

    const file = path.join(VIDEO_DIR, path.basename(lecture.videoFile));
    if (!fs.existsSync(file)) throw new AppError("Video not found", 404);

    res.setHeader("Cache-Control", "private, max-age=0, no-store");
    res.sendFile(file, { dotfiles: "deny" }, (err) => {
      if (err && !res.headersSent) next(err);
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

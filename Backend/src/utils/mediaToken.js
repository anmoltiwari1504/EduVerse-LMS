const jwt = require("jsonwebtoken");

// Signed, short-lived token that lets a <video> element stream one uploaded lecture.
// It carries a purpose claim and no user id, so it cannot be used as an access token.
const TTL = "2h";
const PURPOSE = "lecture-video";

const signLectureVideo = (lectureId) =>
  jwt.sign({ purpose: PURPOSE, lectureId: String(lectureId) }, process.env.JWT_ACCESS_SECRET, { expiresIn: TTL });

// returns the lecture id, or null when the token is missing, expired, or for another purpose
const verifyLectureVideo = (token) => {
  try {
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    if (payload.purpose !== PURPOSE || !payload.lectureId) return null;
    return payload.lectureId;
  } catch {
    return null;
  }
};

// the URL the player should use: a signed media URL for uploaded videos, otherwise the external link
const lectureVideoUrl = (lecture) => {
  if (!lecture) return "";
  if (lecture.videoFile) return `/api/v1/media/lectures/${signLectureVideo(lecture._id)}`;
  return lecture.videoUrl || "";
};

module.exports = { signLectureVideo, verifyLectureVideo, lectureVideoUrl };

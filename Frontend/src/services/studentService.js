import API from "./api";

export const getDashboard = (tz = "Asia/Kolkata") =>
  API.get(`/student/dashboard?tz=${encodeURIComponent(tz)}`).then((r) => r.data);

export const getMyCourses = ({ status = "", search = "" } = {}) =>
  API.get("/student/courses", { params: { status, search } }).then((r) => r.data);

export const completeLecture = (courseId, lectureId, completed = true) =>
  API.post(`/student/courses/${courseId}/lectures/${lectureId}/complete`, { completed }).then((r) => r.data);

export const logStudyTime = (minutes, courseId) =>
  API.post("/student/study-time", { minutes, courseId }).then((r) => r.data);

export const getAssignments = ({ status = "", search = "" } = {}) =>
  API.get("/student/assignments", { params: { status, search } }).then((r) => r.data);

export const submitAssignment = (assignmentId, { content, fileUrl }) =>
  API.post(`/student/assignments/${assignmentId}/submit`, { content, fileUrl }).then((r) => r.data);

export const getCertificates = () =>
  API.get("/student/certificates").then((r) => r.data);

export const getCertificate = (id) =>
  API.get(`/student/certificates/${id}`).then((r) => r.data);

export const getProfile = () =>
  API.get("/student/profile").then((r) => r.data);

export const updateProfile = (data) =>
  API.put("/student/profile", data).then((r) => r.data);

export const changePassword = (data) =>
  API.put("/student/profile/change-password", data).then((r) => r.data);

export const uploadAvatar = (file) => {
  const form = new FormData();
  form.append("avatar", file);
  return API.post("/student/profile/avatar", form).then((r) => r.data);
};

// ---- learning features (Phase 2) ----
export const getCourseBySlug = (slug) =>
  API.get(`/course/${encodeURIComponent(slug)}`).then((r) => r.data);

export const getMyCourseDetail = (courseId) =>
  API.get(`/student/courses/${courseId}`).then((r) => r.data);

export const saveLecturePosition = (courseId, lectureId, body) =>
  API.put(`/student/courses/${courseId}/lectures/${lectureId}/position`, body).then((r) => r.data);

export const getLectureNotes = (courseId, lectureId) =>
  API.get(`/student/courses/${courseId}/lectures/${lectureId}/notes`).then((r) => r.data);

export const getCourseNotes = (courseId) =>
  API.get(`/student/courses/${courseId}/notes`).then((r) => r.data);

export const createLectureNote = (courseId, lectureId, content) =>
  API.post(`/student/courses/${courseId}/lectures/${lectureId}/notes`, { content }).then((r) => r.data);

export const updateNote = (noteId, content) =>
  API.put(`/student/notes/${noteId}`, { content }).then((r) => r.data);

export const deleteNote = (noteId) =>
  API.delete(`/student/notes/${noteId}`).then((r) => r.data);

export const getBookmarks = () =>
  API.get("/student/bookmarks").then((r) => r.data);

export const addBookmark = (body) =>
  API.post("/student/bookmarks", body).then((r) => r.data);

export const removeBookmark = (bookmarkId) =>
  API.delete(`/student/bookmarks/${bookmarkId}`).then((r) => r.data);

export const getCourseReviews = (courseId, page = 1) =>
  API.get(`/course/${courseId}/reviews`, { params: { page } }).then((r) => r.data);

export const submitReview = (courseId, body) =>
  API.post(`/student/courses/${courseId}/reviews`, body).then((r) => r.data);

export const deleteReview = (courseId) =>
  API.delete(`/student/courses/${courseId}/reviews`).then((r) => r.data);

export const getCourseResources = (courseId) =>
  API.get(`/student/courses/${courseId}/resources`).then((r) => r.data);

// file download needs the auth header, so it is fetched as a blob and saved by the caller
export const downloadResource = (resourceId) =>
  API.get(`/student/resources/${resourceId}/download`, { responseType: "blob" }).then((r) => r.data);

export const getRecommendations = (limit = 6) =>
  API.get("/student/recommendations", { params: { limit } }).then((r) => r.data);

export const getLearningSummary = () =>
  API.get("/student/learning-summary").then((r) => r.data);

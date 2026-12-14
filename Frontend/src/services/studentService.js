import API from "./api";

export const getDashboard = (tz = "Asia/Kolkata") =>
  API.get(`/student/dashboard?tz=${encodeURIComponent(tz)}`).then((r) => r.data);

export const getMyCourses = ({ status = "", search = "" } = {}) =>
  API.get("/student/courses", { params: { status, search } }).then((r) => r.data);

export const completeLecture = (courseId, lectureId) =>
  API.post(`/student/courses/${courseId}/lectures/${lectureId}/complete`).then((r) => r.data);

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

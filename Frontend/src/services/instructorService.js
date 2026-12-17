import API from "./api";

// PUBLIC: submit an instructor application (creates a pending instructor account)
export const applyAsInstructor = (data) =>
  API.post("/instructor/apply", data).then((r) => r.data);

// INSTRUCTOR: dashboard summary (profile + stats)
export const getInstructorMe = () =>
  API.get("/instructor/me").then((r) => r.data);

// INSTRUCTOR: update own profile
export const updateInstructorProfile = (data) =>
  API.put("/instructor/profile", data).then((r) => r.data);

// INSTRUCTOR: courses taught by the signed-in instructor
export const getInstructorCourses = () =>
  API.get("/instructor/courses").then((r) => r.data);

// INSTRUCTOR: resources (PDFs, documents, zips) attached to one of their courses
export const getInstructorResources = (courseId) =>
  API.get(`/instructor/courses/${courseId}/resources`).then((r) => r.data);

export const uploadInstructorResource = (courseId, { file, title, description = "" }) => {
  const form = new FormData();
  form.append("file", file);
  form.append("title", title);
  form.append("description", description);
  return API.post(`/instructor/courses/${courseId}/resources`, form).then((r) => r.data);
};

export const deleteInstructorResource = (courseId, resourceId) =>
  API.delete(`/instructor/courses/${courseId}/resources/${resourceId}`).then((r) => r.data);

// ---------- Phase 3: dashboard, courses, lectures, students, analytics, assignments ----------
const withParams = (params = {}) => {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null));
  return { params: clean };
};

export const getInstructorDashboard = () =>
  API.get("/instructor/dashboard").then((r) => r.data);

export const getInstructorAnalytics = (params) =>
  API.get("/instructor/analytics", withParams(params)).then((r) => r.data);

export const listInstructorCourses = (params) =>
  API.get("/instructor/courses", withParams(params)).then((r) => r.data);

export const getInstructorCourse = (courseId) =>
  API.get(`/instructor/courses/${courseId}`).then((r) => r.data);

export const createInstructorCourse = (data) =>
  API.post("/instructor/courses", data).then((r) => r.data);

export const updateInstructorCourse = (courseId, data) =>
  API.put(`/instructor/courses/${courseId}`, data).then((r) => r.data);

export const deleteInstructorCourse = (courseId) =>
  API.delete(`/instructor/courses/${courseId}`).then((r) => r.data);

export const publishInstructorCourse = (courseId) =>
  API.put(`/instructor/courses/${courseId}/publish`).then((r) => r.data);

export const unpublishInstructorCourse = (courseId) =>
  API.put(`/instructor/courses/${courseId}/unpublish`).then((r) => r.data);

export const previewInstructorCourse = (courseId) =>
  API.get(`/instructor/courses/${courseId}/preview`).then((r) => r.data);

export const uploadCourseThumbnail = (courseId, file) => {
  const form = new FormData();
  form.append("thumbnail", file);
  return API.post(`/instructor/courses/${courseId}/thumbnail`, form).then((r) => r.data);
};

export const listInstructorLectures = (courseId) =>
  API.get(`/instructor/courses/${courseId}/lectures`).then((r) => r.data);

export const createInstructorLecture = (courseId, data) =>
  API.post(`/instructor/courses/${courseId}/lectures`, data).then((r) => r.data);

export const updateInstructorLecture = (lectureId, data) =>
  API.put(`/instructor/lectures/${lectureId}`, data).then((r) => r.data);

export const deleteInstructorLecture = (lectureId) =>
  API.delete(`/instructor/lectures/${lectureId}`).then((r) => r.data);

export const reorderInstructorLectures = (courseId, items) =>
  API.put(`/instructor/courses/${courseId}/lectures/reorder`, { items }).then((r) => r.data);

export const renameInstructorSection = (courseId, from, to) =>
  API.put(`/instructor/courses/${courseId}/sections/rename`, { from, to }).then((r) => r.data);

export const uploadLectureVideo = (lectureId, file, onProgress) => {
  const form = new FormData();
  form.append("video", file);
  return API.post(`/instructor/lectures/${lectureId}/video`, form, {
    onUploadProgress: (e) => onProgress && e.total && onProgress(Math.round((e.loaded / e.total) * 100)),
  }).then((r) => r.data);
};

export const listInstructorStudents = (params) =>
  API.get("/instructor/students", withParams(params)).then((r) => r.data);

export const getInstructorStudent = (userId) =>
  API.get(`/instructor/students/${userId}`).then((r) => r.data);

export const listInstructorAssignments = (params) =>
  API.get("/instructor/assignments", withParams(params)).then((r) => r.data);

export const createInstructorAssignment = (courseId, data) =>
  API.post(`/instructor/courses/${courseId}/assignments`, data).then((r) => r.data);

export const updateInstructorAssignment = (assignmentId, data) =>
  API.put(`/instructor/assignments/${assignmentId}`, data).then((r) => r.data);

export const deleteInstructorAssignment = (assignmentId) =>
  API.delete(`/instructor/assignments/${assignmentId}`).then((r) => r.data);

export const getInstructorSubmissions = (assignmentId) =>
  API.get(`/instructor/assignments/${assignmentId}/submissions`).then((r) => r.data);

export const gradeInstructorSubmission = (submissionId, data) =>
  API.put(`/instructor/submissions/${submissionId}/grade`, data).then((r) => r.data);

export const uploadInstructorAvatar = (file) => {
  const form = new FormData();
  form.append("avatar", file);
  return API.post("/instructor/profile/avatar", form).then((r) => r.data);
};

// public: free-preview lecture (no login needed)
export const getFreePreview = (courseId, lectureId) =>
  API.get(`/course/${courseId}/lectures/${lectureId}/preview`).then((r) => r.data);

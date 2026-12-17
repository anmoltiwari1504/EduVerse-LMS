import API from "./api";

// Every call goes to an endpoint that checks ownership or enrollment on the backend.
const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : "";
};

// ---- instructor: question banks and questions ----
export const listQuestionBanks = (params) => API.get(`/instructor/question-banks${qs(params)}`).then((r) => r.data);
export const createQuestionBank = (data) => API.post("/instructor/question-banks", data).then((r) => r.data);
export const updateQuestionBank = (bankId, data) => API.put(`/instructor/question-banks/${bankId}`, data).then((r) => r.data);
export const deleteQuestionBank = (bankId) => API.delete(`/instructor/question-banks/${bankId}`).then((r) => r.data);
export const listBankQuestions = (bankId, params) => API.get(`/instructor/question-banks/${bankId}/questions${qs(params)}`).then((r) => r.data);
export const createQuestion = (bankId, data) => API.post(`/instructor/question-banks/${bankId}/questions`, data).then((r) => r.data);
export const updateQuestion = (questionId, data) => API.put(`/instructor/questions/${questionId}`, data).then((r) => r.data);
export const deleteQuestion = (questionId) => API.delete(`/instructor/questions/${questionId}`).then((r) => r.data);

// ---- instructor: examinations ----
export const listExams = (params) => API.get(`/instructor/exams${qs(params)}`).then((r) => r.data);
export const getExam = (examId) => API.get(`/instructor/exams/${examId}`).then((r) => r.data);
export const createExam = (data) => API.post("/instructor/exams", data).then((r) => r.data);
export const updateExam = (examId, data) => API.put(`/instructor/exams/${examId}`, data).then((r) => r.data);
export const deleteExam = (examId) => API.delete(`/instructor/exams/${examId}`).then((r) => r.data);
export const setExamStatus = (examId, action) => API.post(`/instructor/exams/${examId}/status`, { action }).then((r) => r.data);
export const previewExam = (examId) => API.get(`/instructor/exams/${examId}/preview`).then((r) => r.data);
export const getExamAnalytics = (examId) => API.get(`/instructor/exams/${examId}/analytics`).then((r) => r.data);
export const listExamAttempts = (examId, params) => API.get(`/instructor/exams/${examId}/attempts${qs(params)}`).then((r) => r.data);
export const getExamAttempt = (attemptId) => API.get(`/instructor/attempts/${attemptId}`).then((r) => r.data);
export const getCourseExamAnalytics = (params) => API.get(`/instructor/analytics/exams${qs(params)}`).then((r) => r.data);
// CSV download: the request carries the Bearer token, so it goes through the API client and is saved as a file
export const downloadExamCsv = (examId) =>
  API.get(`/instructor/exams/${examId}/export.csv`, { responseType: "blob" }).then((r) => {
    const cd = r.headers["content-disposition"] || "";
    const name = (cd.match(/filename="([^"]+)"/) || [])[1] || "exam-results.csv";
    const url = URL.createObjectURL(r.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

// ---- student: examinations ----
export const listStudentExams = () => API.get("/student/exams").then((r) => r.data);
export const getStudentExam = (examId) => API.get(`/student/exams/${examId}`).then((r) => r.data);
export const getStudentExamHistory = (examId) => API.get(`/student/exams/${examId}/attempts`).then((r) => r.data);
export const startStudentExam = (examId) => API.post(`/student/exams/${examId}/attempts`).then((r) => r.data);
export const getStudentAttempt = (attemptId) => API.get(`/student/attempts/${attemptId}`).then((r) => r.data);
export const saveStudentAnswers = (attemptId, answers) => API.put(`/student/attempts/${attemptId}/answers`, { answers }).then((r) => r.data);
export const submitStudentAttempt = (attemptId) => API.post(`/student/attempts/${attemptId}/submit`).then((r) => r.data);

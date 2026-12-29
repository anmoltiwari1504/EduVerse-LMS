import API from "./api";

export const getAiStatus = async () => {
  const { data } = await API.get("/ai/status");
  return data;
};

export const getMyAiUsage = async () => {
  const { data } = await API.get("/ai/usage");
  return data;
};

export const pingAi = async (prompt) => {
  const { data } = await API.post("/ai/ping", prompt ? { prompt } : {});
  return data;
};

// ---- Phase 2: AI Personal Tutor ----
export const listTutorConversations = () =>
  API.get("/ai/tutor/conversations").then((r) => r.data);

export const createTutorConversation = (payload = {}) =>
  API.post("/ai/tutor/conversations", payload).then((r) => r.data);

export const getTutorConversation = (id) =>
  API.get(`/ai/tutor/conversations/${id}`).then((r) => r.data);

export const renameTutorConversation = (id, title) =>
  API.patch(`/ai/tutor/conversations/${id}`, { title }).then((r) => r.data);

export const deleteTutorConversation = (id) =>
  API.delete(`/ai/tutor/conversations/${id}`).then((r) => r.data);

export const sendTutorMessage = (id, payload) =>
  API.post(`/ai/tutor/conversations/${id}/messages`, { ...payload, stream: false }).then((r) => r.data);

export const streamTutorMessage = async (id, payload, { onDelta, signal } = {}) => {
  const baseUrl = API.defaults.baseURL || "";
  const token = localStorage.getItem("token");

  const res = await fetch(`${baseUrl}/ai/tutor/conversations/${id}/messages`, {
    method: "POST",
    credentials: "include",
    signal,
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ ...payload, stream: true }),
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.message) msg = errJson.message;
    } catch {
      /* ignore non-json error */
    }
    throw new Error(msg);
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("text/event-stream") || !res.body) {
    return res.json();
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let donePayload = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const frames = buffer.split("\n\n");
    buffer = frames.pop() || "";

    for (const frame of frames) {
      let eventName = "message";
      const dataLines = [];
      for (const line of frame.split("\n")) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      }
      if (!dataLines.length) continue;

      const raw = dataLines.join("\n");
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        continue;
      }

      if (eventName === "chunk" && parsed.delta) {
        onDelta?.(parsed.delta);
      } else if (eventName === "done") {
        donePayload = parsed;
      } else if (eventName === "error") {
        throw new Error(parsed.message || "AI stream interrupted");
      }
    }
  }

  return donePayload;
};

// ---- Phase 3: RAG & Course Knowledge Retrieval ----
export const listCourseAiDocuments = (courseId) =>
  API.get(`/ai/rag/courses/${courseId}/documents`).then((r) => r.data);

export const processAiDocument = (payload) =>
  API.post("/ai/rag/documents/process", payload).then((r) => r.data);

export const retryAiDocument = (documentId) =>
  API.post(`/ai/rag/documents/${documentId}/retry`).then((r) => r.data);

export const deleteAiDocument = (documentId) =>
  API.delete(`/ai/rag/documents/${documentId}`).then((r) => r.data);

export const searchCourseMaterials = (payload) =>
  API.post("/ai/rag/search", payload).then((r) => r.data);

// ---- Phase 4: AI Summaries, Notes & Quiz Generation ----
export const generateAiSummary = (payload) =>
  API.post("/ai/study/summaries", payload).then((r) => r.data);

export const generateAiQuiz = (payload) =>
  API.post("/ai/study/quizzes/generate", payload).then((r) => r.data);

export const listAiGeneratedQuestions = (params = {}) =>
  API.get("/ai/study/questions", { params }).then((r) => r.data);

export const updateAiGeneratedQuestion = (id, payload) =>
  API.put(`/ai/study/questions/${id}`, payload).then((r) => r.data);

export const evaluateAiPracticeQuiz = (answers) =>
  API.post("/ai/study/quizzes/evaluate", { answers }).then((r) => r.data);

export const approveAiQuestion = (id, bankId) =>
  API.post(`/ai/study/questions/${id}/approve`, bankId ? { bankId } : {}).then((r) => r.data);

export const rejectAiQuestion = (id) =>
  API.post(`/ai/study/questions/${id}/reject`).then((r) => r.data);

// ---- Phase 5: Personalized Learning Path ----
export const getAiLearningInsights = () =>
  API.get("/ai/learning/insights").then((r) => r.data);

export const generateAiLearningPlan = (payload = {}) =>
  API.post("/ai/learning/plan", payload).then((r) => r.data);

export const updateAiPlanGoal = (goalId, completed) =>
  API.patch(`/ai/learning/plan/goals/${goalId}`, { completed }).then((r) => r.data);

// ---- Phase 6: AI Instructor Assistant ----
export const getAiCourseInsights = (courseId) =>
  API.get(`/ai/instructor/courses/${courseId}/insights`).then((r) => r.data);

export const analyzeAiSubmission = (submissionId, rubric = "") =>
  API.post(`/ai/instructor/submissions/${submissionId}/analyze`, { rubric }).then((r) => r.data);

export const generateAiInstructorContent = (payload) =>
  API.post("/ai/instructor/content", payload).then((r) => r.data);

// ---- Phase 7: Admin AI Management ----
export const getAdminAiOverview = () =>
  API.get("/ai/admin/overview").then((r) => r.data);

export const updateAdminAiSettings = (payload) =>
  API.put("/ai/admin/settings", payload).then((r) => r.data);

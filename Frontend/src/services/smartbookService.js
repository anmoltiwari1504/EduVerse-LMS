import API from "./api";

const unwrap = (r) => r.data;

// notebooks
export const listNotebooks = (archived = false) =>
  API.get("/smartbook/notebooks", { params: { archived } }).then(unwrap);
export const createNotebook = (body) => API.post("/smartbook/notebooks", body).then(unwrap);
export const getNotebook = (id) => API.get(`/smartbook/notebooks/${id}`).then(unwrap);
export const updateNotebook = (id, body) => API.patch(`/smartbook/notebooks/${id}`, body).then(unwrap);
export const deleteNotebook = (id) => API.delete(`/smartbook/notebooks/${id}`).then(unwrap);

// pages
export const createPage = (notebookId, title) => API.post(`/smartbook/notebooks/${notebookId}/pages`, { title }).then(unwrap);
export const reorderPages = (notebookId, pageIds) => API.patch(`/smartbook/notebooks/${notebookId}/pages/order`, { pageIds }).then(unwrap);
export const getPage = (pageId) => API.get(`/smartbook/pages/${pageId}`).then(unwrap);
export const renamePage = (pageId, title) => API.patch(`/smartbook/pages/${pageId}`, { title }).then(unwrap);
export const deletePage = (pageId) => API.delete(`/smartbook/pages/${pageId}`).then(unwrap);
export const savePageContent = (pageId, content, baseRevision) =>
  API.put(`/smartbook/pages/${pageId}/content`, { content, baseRevision }).then(unwrap);

// task lists and tasks
export const listTaskLists = () => API.get("/smartbook/tasks/lists").then(unwrap);
export const createTaskList = (body) => API.post("/smartbook/tasks/lists", body).then(unwrap);
export const updateTaskList = (id, body) => API.patch(`/smartbook/tasks/lists/${id}`, body).then(unwrap);
export const deleteTaskList = (id) => API.delete(`/smartbook/tasks/lists/${id}`).then(unwrap);
export const listTasks = (params = {}) => API.get("/smartbook/tasks", { params }).then(unwrap);
export const getTaskSummary = () => API.get("/smartbook/tasks/summary").then(unwrap);
export const createTask = (body) => API.post("/smartbook/tasks", body).then(unwrap);
export const updateTask = (id, body) => API.patch(`/smartbook/tasks/${id}`, body).then(unwrap);
export const setTaskStatus = (id, status) => API.patch(`/smartbook/tasks/${id}/status`, { status }).then(unwrap);
export const deleteTask = (id) => API.delete(`/smartbook/tasks/${id}`).then(unwrap);

// planner
export const listPlan = (from, to) => API.get("/smartbook/planner", { params: { from, to } }).then(unwrap);
export const createPlan = (body) => API.post("/smartbook/planner", body).then(unwrap);
export const updatePlan = (id, body) => API.patch(`/smartbook/planner/${id}`, body).then(unwrap);
export const deletePlan = (id) => API.delete(`/smartbook/planner/${id}`).then(unwrap);
export const getPlanStats = (from, to, tz) => API.get("/smartbook/planner/stats", { params: { from, to, tz } }).then(unwrap);

// preferences
export const getPreferences = () => API.get("/smartbook/preferences").then(unwrap);
export const updatePreferences = (body) => API.put("/smartbook/preferences", body).then(unwrap);

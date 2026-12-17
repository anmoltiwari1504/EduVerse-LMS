import API from "./api";

// Admin calls for courses, enrolments, coupons, moderation, audit, support, announcements, refunds, analytics and reports.
// Every endpoint enforces the admin role on the server; these helpers only build the requests.
const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : "";
};
const get = (path, params) => API.get(`${path}${qs(params)}`).then((r) => r.data);
const send = (method, path, body) => API.request({ method, url: path, data: body }).then((r) => r.data);

// ---- courses and enrolments (replace the old mock data) ----
export const listAdminCourses = (params) => get("/anmol/courses", params);
export const createAdminCourse = (data) => send("post", "/anmol/courses", data);
export const uploadAdminCourseThumbnail = (id, file) => {
  const fd = new FormData();
  fd.append("thumbnail", file);
  return API.post(`/anmol/courses/${id}/thumbnail`, fd, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data);
};
export const updateAdminCourse = (id, data) => send("put", `/anmol/courses/${id}`, data);
export const deleteAdminCourse = (id) => send("delete", `/anmol/courses/${id}`);
export const publishAdminCourse = (id) => send("put", `/anmol/courses/${id}/publish`);
export const unpublishAdminCourse = (id) => send("put", `/anmol/courses/${id}/unpublish`);
export const listEnrollments = (params) => get("/anmol/enrollments", params);
export const verifyEnrollment = (id) => send("put", `/anmol/enrollments/${id}/verify`);
export const cancelEnrollment = (id) => send("put", `/anmol/enrollments/${id}/cancel`);
export const listAdminUsers = (params) => get("/anmol/users", params);

// ---- coupons ----
export const listCoupons = (params) => get("/anmol/coupons", params);
export const getCoupon = (id) => get(`/anmol/coupons/${id}`);
export const createCoupon = (data) => send("post", "/anmol/coupons", data);
export const updateCoupon = (id, data) => send("put", `/anmol/coupons/${id}`, data);
export const setCouponStatus = (id, isActive) => send("patch", `/anmol/coupons/${id}/status`, { isActive });
export const deleteCoupon = (id) => send("delete", `/anmol/coupons/${id}`);
export const previewCoupon = (data) => send("post", "/anmol/coupons/preview", data);

// ---- course moderation ----
export const listModerationCourses = (params) => get("/anmol/moderation/courses", params);
export const getModerationOverview = () => get("/anmol/moderation/overview");
export const suspendCourse = (id, reason) => send("post", `/anmol/courses/${id}/suspend`, { reason });
export const restoreCourse = (id, reason) => send("post", `/anmol/courses/${id}/restore`, { reason });
export const rejectCourse = (id, reason) => send("post", `/anmol/courses/${id}/reject`, { reason });
export const getCourseModerationHistory = (id) => get(`/anmol/courses/${id}/moderation-history`);
export const getCourseInstructor = (id) => get(`/anmol/courses/${id}/instructor`);

// ---- review queue and instructor decisions (existing endpoints) ----
export const getReviewQueue = () => get("/anmol/review-queue");
export const approveInstructor = (id) => send("put", `/anmol/instructor/approve/${id}`);
export const rejectInstructor = (id) => send("put", `/anmol/instructor/reject/${id}`);

// ---- audit log (read-only) ----
export const listAuditLogs = (params) => get("/anmol/audit-logs", params);

// ---- support tickets (admin) ----
export const getSupportOverview = () => get("/anmol/support/overview");
export const listSupportTickets = (params) => get("/anmol/support/tickets", params);
export const getSupportTicket = (id) => get(`/anmol/support/tickets/${id}`);
export const updateSupportTicket = (id, data) => send("patch", `/anmol/support/tickets/${id}`, data);
export const replySupportTicket = (id, body) => send("post", `/anmol/support/tickets/${id}/messages`, { body });

// ---- platform announcements ----
export const listAnnouncements = (params) => get("/anmol/announcements", params);
export const createAnnouncement = (data) => send("post", "/anmol/announcements", data);
export const updateAnnouncement = (id, data) => send("put", `/anmol/announcements/${id}`, data);
export const setAnnouncementStatus = (id, status) => send("patch", `/anmol/announcements/${id}/status`, { status });
export const deleteAnnouncement = (id) => send("delete", `/anmol/announcements/${id}`);
export const getAnnouncementHistory = (id) => get(`/anmol/announcements/${id}/history`);

// ---- refund records (decisions only; the screens never move money) ----
export const getRefundOverview = () => get("/anmol/refunds/overview");
export const listRefunds = (params) => get("/anmol/refunds", params);
export const getRefund = (id) => get(`/anmol/refunds/${id}`);
export const approveRefund = (id, body) => send("post", `/anmol/refunds/${id}/approve`, body);
export const rejectRefund = (id, note) => send("post", `/anmol/refunds/${id}/reject`, { note });
export const recordRefundSettlement = (id, body) => send("post", `/anmol/refunds/${id}/settlement`, body);

// ---- analytics and reports ----
export const getRevenue = (params) => get("/anmol/analytics/revenue", params);
export const getReport = (params) => get("/anmol/reports", params);
export const getDashboard = (params) => get("/anmol/dashboard", params);

// CSV downloads: the request carries the admin token through the shared client
export const downloadCsv = (path, params) => API.get(`${path}${qs(params)}`, { responseType: "blob" }).then((r) => r.data);

// ---- personal notes (admin only) ----
export const listAdminNotes = (params) => get("/anmol/notes", params);
export const createAdminNote = (data) => send("post", "/anmol/notes", data);
export const updateAdminNote = (id, data) => send("put", `/anmol/notes/${id}`, data);
export const deleteAdminNote = (id) => send("delete", `/anmol/notes/${id}`);

// ---- payment requests (admin approval workflow) ----
export const listPaymentRequests = (params) => get("/anmol/payment-requests", params);
export const approvePaymentRequest = (id) => send("post", `/anmol/payment-requests/${id}/approve`);
export const rejectPaymentRequest = (id, reason) => send("post", `/anmol/payment-requests/${id}/reject`, { reason });


export const blobErrorMessage = async (err, fallback) => {
  try {
    const text = await err.response.data.text();
    return JSON.parse(text).message || fallback;
  } catch {
    return fallback;
  }
};

export const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Downloads a CSV from an admin export endpoint and saves it through a temporary object URL.
export const saveCsv = async (path, params, filename) => {
  const blob = await downloadCsv(path, params);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

import API from "./api";

// Student refund requests. Submitting creates a request record only; the EduVerse team decides.
export const listEligibleEnrollments = () => API.get("/student/refunds/eligible").then((r) => r.data);
export const listMyRefunds = (params) => API.get("/student/refunds", { params }).then((r) => r.data);
export const requestRefund = (data) => API.post("/student/refunds", data).then((r) => r.data);

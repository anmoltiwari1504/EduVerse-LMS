import API from "./api";

// Student and instructor support tickets. The server only returns tickets the caller created.
const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : "";
};

export const listMyTickets = (params) => API.get(`/support/tickets${qs(params)}`).then((r) => r.data);
export const createTicket = (data) => API.post("/support/tickets", data).then((r) => r.data);
export const getMyTicket = (id) => API.get(`/support/tickets/${id}`).then((r) => r.data);
export const replyToMyTicket = (id, body) => API.post(`/support/tickets/${id}/messages`, { body }).then((r) => r.data);
export const closeMyTicket = (id) => API.post(`/support/tickets/${id}/close`).then((r) => r.data);

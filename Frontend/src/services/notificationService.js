import API from "./api";

export const getNotifications = () =>
  API.get("/notifications").then((r) => r.data);

export const markAllNotificationsRead = () =>
  API.post("/notifications/read-all").then((r) => r.data);

export const markNotificationRead = (id) =>
  API.post(`/notifications/${id}/read`).then((r) => r.data);

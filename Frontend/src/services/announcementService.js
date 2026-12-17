import API from "./api";

// Live announcements for the signed-in user's role
export const getActiveAnnouncements = () => API.get("/announcements/active").then((r) => r.data);

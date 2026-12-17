import API from "../services/api";

// Fired whenever the signed-in user is saved, so the navbar and sidebars refresh without a reload.
export const USER_UPDATED_EVENT = "eduverse:user-updated";

export function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
}

export function setStoredUser(user) {
  localStorage.setItem("user", JSON.stringify(user));
  window.dispatchEvent(new Event(USER_UPDATED_EVENT));
}

// Turns a server path such as /uploads/avatars/x.jpg into a full URL on the API host.
export function fileUrl(path) {
  if (!path) return "";
  if (/^(https?:|blob:|data:|\/src\/|\/assets\/)/.test(path)) return path;
  const host = (API.defaults.baseURL || "").replace(/\/api\/v1\/?$/, "");
  return host + path;
}

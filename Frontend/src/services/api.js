import axios from "axios";
const BASE_URL = import.meta.env.VITE_API_URL || "https://eduverse-lms-1-55g1.onrender.com/api/v1";// adjust if needed

const API = axios.create({
  baseURL: BASE_URL,
  withCredentials: true // VERY IMPORTANT (for cookies)
});

// Optional: attach access token automatically
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ---- silent token refresh -------------------------------------------------
// Access tokens live 15 minutes. When the API answers 401 TOKEN_EXPIRED we call /auth/refresh once
// (httpOnly cookie), store the new token and replay the original request.
let refreshing = null;

const refreshAccessToken = () => {
  if (!refreshing) {
    refreshing = axios
      .post(`${BASE_URL}/auth/refresh`, null, { withCredentials: true })
      .then((res) => {
        localStorage.setItem("token", res.data.accessToken);
        if (res.data.visiter) localStorage.setItem("user", JSON.stringify(res.data.visiter));
        return res.data.accessToken;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
};

API.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const expired = error.response?.status === 401 && error.response?.data?.code === "TOKEN_EXPIRED";

    // never try to refresh for the auth endpoints themselves
    const isAuthCall = /\/(auth\/(refresh|login|register|logout)|anmol-auth\/)/.test(original?.url || "");

    if (!expired || !original || original._retried || isAuthCall) {
      return Promise.reject(error);
    }

    original._retried = true;
    try {
      const token = await refreshAccessToken();
      original.headers.Authorization = `Bearer ${token}`;
      return API(original);
    } catch {
      // session is really over
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (window.location.pathname.startsWith("/anmol") && !window.location.pathname.startsWith("/anmol/login")) {
        window.location.assign("/anmol/login");
      }
      return Promise.reject(error);
    }
  }
);

export default API;
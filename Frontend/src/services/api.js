
import axios from "axios";

// Backend API URL
const BASE_URL =
  import.meta.env.VITE_API_URL ||
  "https://eduverse-lms-1-55g1.onrender.com/api/v1";

// Axios instance (do not force a default Content-Type so FormData sets its multipart boundary automatically)
const API = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

// Attach access token automatically and ensure FormData uses multipart boundary
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (config.data instanceof FormData) {
      if (typeof config.headers?.delete === "function") {
        config.headers.delete("Content-Type");
      } else if (config.headers) {
        delete config.headers["Content-Type"];
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Refresh token handling
let refreshing = null;

const refreshAccessToken = () => {
  if (!refreshing) {
    refreshing = axios
      .post(
        `${BASE_URL}/auth/refresh`,
        null,
        { withCredentials: true }
      )
      .then((res) => {
        const accessToken = res.data.accessToken;

        if (!accessToken) {
          throw new Error("Access token missing from refresh response");
        }

        localStorage.setItem("token", accessToken);

        if (res.data.visiter) {
          localStorage.setItem(
            "user",
            JSON.stringify(res.data.visiter)
          );
        }

        return accessToken;
      })
      .finally(() => {
        refreshing = null;
      });
  }

  return refreshing;
};

// Response interceptor
API.interceptors.response.use(
  (response) => response,

  async (error) => {
    const original = error.config;

    if (!original) {
      return Promise.reject(error);
    }

    const expired =
      error.response?.status === 401 &&
      error.response?.data?.code === "TOKEN_EXPIRED";

    // Do not refresh authentication requests
    const isAuthCall =
      /\/auth\/(refresh|login|register|logout|email\/request-code|email\/verify-code|google)/.test(
        original.url || ""
      );

    if (
      !expired ||
      !original ||
      original._retried ||
      isAuthCall
    ) {
      return Promise.reject(error);
    }

    original._retried = true;

    try {
      const token = await refreshAccessToken();

      original.headers = original.headers || {};
      original.headers.Authorization = `Bearer ${token}`;

      return API(original);
    } catch (refreshError) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      if (
        window.location.pathname.startsWith("/anmol") &&
        !window.location.pathname.startsWith("/anmol/login")
      ) {
        window.location.assign("/anmol/login");
      }

      return Promise.reject(refreshError);
    }
  }
);

export default API;

import API from "./api";

// Step 1: ask the server to e-mail a 6-digit code to the admin mailbox
export const requestAdminOtp = async (email) => {
  const res = await API.post("/anmol-auth/request-otp", { email });
  return res.data; // { expiresInSeconds, resendAfterSeconds }
};

// Step 2: check the code -> returns { otpToken } that unlocks the password step
export const verifyAdminOtp = async (email, code) => {
  const res = await API.post("/anmol-auth/verify-otp", { email, code });
  return res.data;
};

// Step 3: password + otpToken -> real session
export const adminLogin = async (otpToken, password) => {
  const res = await API.post("/anmol-auth/login", { otpToken, password });
  localStorage.setItem("token", res.data.accessToken);
  localStorage.setItem("user", JSON.stringify(res.data.visiter));
  return res.data;
};

export const adminLogout = async () => {
  try {
    await API.post("/auth/logout");
  } catch {
    // clear the local session even if the request fails
  }
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};

export const getStoredAdmin = () => {
  try {
    return JSON.parse(localStorage.getItem("user")) || null;
  } catch {
    return null;
  }
};

// true only when the stored token is valid AND belongs to an admin (token refresh is handled by api.js)
export const checkAdminSession = async () => {
  if (!localStorage.getItem("token")) return false;
  try {
    const res = await API.get("/auth/me", { timeout: 8000 });
    if (res.data?.visiter?.role !== "admin") return false;
    localStorage.setItem("user", JSON.stringify(res.data.visiter));
    return true;
  } catch {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    return false;
  }
};
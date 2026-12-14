import API from "./api";

// REGISTER
export const registerUser = async (data) => {
  const res = await API.post("/auth/register", data);
  return res.data;
};

// LOGIN
export const loginUser = async (data) => {
  const res = await API.post("/auth/login", data);
  console.log(res);
  return res.data;
};


// EMAIL VERIFICATION: send a 6-digit code to a new address
export const requestEmailCode = async (usermail) => {
  const res = await API.post("/auth/email/request-code", { usermail });
  return res.data;
};

// EMAIL VERIFICATION: check the code; returns emailVerificationToken on success
export const verifyEmailCode = async (usermail, code) => {
  const res = await API.post("/auth/email/verify-code", { usermail, code });
  return res.data;
};

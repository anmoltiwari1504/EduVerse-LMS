import API from "./api";

export const submitContactMessage = async (payload) => {
  const { data } = await API.post("/contact", payload);
  return data;
};

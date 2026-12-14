import API from "./api";

// PUBLIC: submit an instructor application (creates a pending instructor account)
export const applyAsInstructor = (data) =>
  API.post("/instructor/apply", data).then((r) => r.data);

// INSTRUCTOR: dashboard summary (profile + stats)
export const getInstructorMe = () =>
  API.get("/instructor/me").then((r) => r.data);

// INSTRUCTOR: update own profile
export const updateInstructorProfile = (data) =>
  API.put("/instructor/profile", data).then((r) => r.data);

// INSTRUCTOR: courses taught by the signed-in instructor
export const getInstructorCourses = () =>
  API.get("/instructor/courses").then((r) => r.data);

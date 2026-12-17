import API from "../services/api";

let cachedCourses = null;
let cachedAt = 0;
let pendingPromise = null;
const TTL_MS = 30 * 1000;

export function getCachedCoursesSync() {
  if (cachedCourses && Date.now() - cachedAt < TTL_MS) return cachedCourses;
  return null;
}

export async function fetchPublishedCourses(limit = 50) {
  const fresh = getCachedCoursesSync();
  if (fresh) return fresh;
  if (!pendingPromise) {
    pendingPromise = API.get("/course", { params: { limit } })
      .then((res) => {
        const list = (res.data.courses || []).filter((c) => c.isPublished !== false);
        cachedCourses = list;
        cachedAt = Date.now();
        return list;
      })
      .finally(() => {
        pendingPromise = null;
      });
  }
  return pendingPromise;
}

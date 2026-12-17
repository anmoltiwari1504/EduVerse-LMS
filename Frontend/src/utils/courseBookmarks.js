import { useEffect, useState } from "react";
import { getBookmarks, addBookmark, removeBookmark } from "../services/studentService";
import { readStoredUser } from "./session";

// Shared cache of the student's course bookmarks: courseId -> bookmarkId.
// One request serves every course card on the page.
let cache = null;          // Map | null
let loading = null;        // Promise | null
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

const isStudent = () => !!localStorage.getItem("token") && readStoredUser()?.role === "student";

export function resetCourseBookmarks() {
  cache = null;
  loading = null;
  emit();
}

export function ensureCourseBookmarks() {
  if (!isStudent()) return Promise.resolve(new Map());
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = getBookmarks()
      .then((r) => {
        cache = new Map(
          (r.bookmarks || []).filter((b) => !b.lectureId).map((b) => [String(b.courseId), b.id]),
        );
        emit();
        return cache;
      })
      .finally(() => { loading = null; });
  }
  return loading;
}

export async function toggleCourseBookmark(courseId) {
  await ensureCourseBookmarks();
  const key = String(courseId);
  const existing = cache.get(key);
  if (existing) {
    await removeBookmark(existing);
    cache.delete(key);
  } else {
    const r = await addBookmark({ courseId: key });
    cache.set(key, r.bookmark.id);
  }
  emit();
  return !existing;
}

// React hook: whether the course is bookmarked, and whether the viewer can bookmark at all.
export function useCourseBookmark(courseId) {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    ensureCourseBookmarks().catch(() => {});
    return () => listeners.delete(fn);
  }, []);
  return {
    canBookmark: isStudent(),
    bookmarked: !!cache && cache.has(String(courseId)),
  };
}

// Static placeholder data so the student UI renders. Replace with API data later.
import { courseData } from "../../data/courseData";

const bySlug = (slug) => courseData.find((c) => c.slug === slug);

// progress / status are placeholders; title, thumbnail, instructor come from the site's course data
const enrolled = [
  { slug: "mern-stack", category: "Web", progress: 72, lessons: "26 / 36", next: "Express Routing", status: "active" },
  { slug: "machine-learning", category: "AI / ML", progress: 38, lessons: "14 / 38", next: "Linear Regression", status: "active" },
  { slug: "dsa-mastery", category: "DSA", progress: 100, lessons: "52 / 52", next: "—", status: "completed" },
  { slug: "ui-ux-design", category: "Design", progress: 100, lessons: "30 / 30", next: "—", status: "completed" },
  { slug: "aws-cloud", category: "Cloud", progress: 8, lessons: "2 / 24", next: "IAM Basics", status: "active" },
];

export const myCourses = enrolled.map((e, i) => {
  const c = bySlug(e.slug) || {};
  return { id: i + 1, ...e, title: c.title || e.slug, instructor: c.instructor || "Instructor", thumbnail: c.thumbnail, duration: c.duration };
});

export const stats = [
  { label: "Enrolled Courses", value: "5", delta: "+1", up: true, icon: "📚" },
  { label: "Hours Learned", value: "62h", delta: "+6h", up: true, icon: "⏱" },
  { label: "Completed Lessons", value: "148", delta: "+22", up: true, icon: "✅" },
  { label: "Certificates", value: "2", delta: "+1", up: true, icon: "🏅" },
];

export const assignments = [
  { id: 1, title: "Build a REST API with Express", course: "MERN Stack Development", due: "24 Oct 2026", status: "pending" },
  { id: 2, title: "Linear Regression Notebook", course: "Machine Learning Mastery", due: "27 Oct 2026", status: "pending" },
  { id: 3, title: "JWT Authentication Task", course: "MERN Stack Development", due: "18 Oct 2026", status: "completed" },
  { id: 4, title: "IAM Policy Quiz", course: "AWS Cloud Engineering", due: "15 Oct 2026", status: "cancelled" },
];

export const certificates = [
  { id: 1, title: "DSA Mastery", issued: "02 Sep 2026", code: "EV-DSA-2291" },
  { id: 2, title: "UI/UX Design Professional", issued: "19 Sep 2026", code: "EV-UIX-3318" },
];

export const week = [
  { d: "Mon", v: 2.5 }, { d: "Tue", v: 1.5 }, { d: "Wed", v: 3 }, { d: "Thu", v: 0.5 },
  { d: "Fri", v: 2 }, { d: "Sat", v: 4 }, { d: "Sun", v: 1 },
];

export const upcoming = [
  { text: "Live doubt session — MERN Stack", time: "Today, 6:00 PM", dot: "#818cf8" },
  { text: "Assignment due: Express REST API", time: "24 Oct", dot: "#f59e0b" },
  { text: "ML weekly quiz", time: "26 Oct", dot: "#c084fc" },
];

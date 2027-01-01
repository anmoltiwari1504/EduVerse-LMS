import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { getCourseAccessBySlug } from "../services/paymentService";
import "../styles/eduverse-visuals.css";
import KnowledgeScene from "../components/three/KnowledgeScene";
import { fileUrl } from "../utils/session";
import {
  getCourseBySlug, getMyCourseDetail, saveLecturePosition, getLectureNotes, getCourseNotes,
  createLectureNote, updateNote, deleteNote, getBookmarks, addBookmark, removeBookmark,
  getCourseReviews, submitReview, deleteReview, getCourseResources, downloadResource, completeLecture,
} from "../services/studentService";

// Only students who bought the course can open the lessons.
// Everyone else is sent back to the course page to purchase it.
const toastOpts = { autoClose: 1500, position: "bottom-left", theme: "dark" };
const errorText = (err, fallback) => err?.response?.data?.message || err?.message || fallback;
const formatTime = (s) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const smallBtn = {
  background: "var(--surface)", color: "var(--primary)", border: "1px solid var(--border)",
  borderRadius: 8, padding: "0.35rem 0.8rem", cursor: "pointer", fontFamily: "inherit", fontSize: "0.8rem", fontWeight: 600,
};
const textareaStyle = {
  width: "100%", minHeight: 100, background: "var(--surface)", border: "1px solid var(--border)",
  borderRadius: 12, color: "var(--text)", padding: "0.9rem", fontFamily: "inherit", fontSize: "0.9rem", resize: "vertical",
};

// Only students who bought the course can open the lessons.
// The course and its lectures come from the database.
export default function LearnPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null); // real course from the API
  const [loadFailed, setLoadFailed] = useState(false);
  const [status, setStatus] = useState("checking"); // checking | allowed | denied

  useEffect(() => {
    let alive = true;
    getCourseBySlug(slug)
      .then((r) => { if (alive) setCourse(r.course); })
      .catch(() => { if (alive) setLoadFailed(true); });
    return () => { alive = false; };
  }, [slug]);

  useEffect(() => {
    let alive = true;
    if (!course) return;
    getCourseAccessBySlug(course.slug)
      .then((r) => {
        if (!alive) return;
        if (r.hasAccess) {
          setStatus("allowed");
        } else {
          setStatus("denied");
        }
      })
      .catch(() => {
        if (!alive) return;
        setStatus("denied");
      });
    return () => { alive = false; };
  }, [course, slug, navigate]);

  if (loadFailed) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)", color: "var(--muted)" }}>
        Course not found. <Link to="/courses" style={{ marginLeft: 6, color: "var(--primary)", fontWeight: 600 }}>Browse courses</Link>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--bg)", color: "var(--text)", padding: "1.5rem", textAlign: "center" }}>
        <div style={{ maxWidth: 420, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: "2rem", boxShadow: "var(--shadow-md)" }}>
          <div style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: 8 }}>Access Denied</div>
          <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginBottom: "1.25rem" }}>
            Purchase this course and wait for admin verification to unlock the lessons.
          </p>
          <Link
            to={`/course/${slug}`}
            style={{ display: "inline-block", padding: "0.7rem 1.4rem", borderRadius: 10, background: "var(--primary)", color: "#fff", textDecoration: "none", fontWeight: 600 }}
          >
            Go to Course Page
          </Link>
        </div>
      </div>
    );
  }

  if (!course || status !== "allowed") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)", color: "var(--muted)" }}>
        Checking your access…
      </div>
    );
  }

  return <LearnContent apiCourse={course} />;
}

function LearnContent({ apiCourse }) {
  const courseId = apiCourse._id;
  const navigate = useNavigate();

  // lectures, progress and saved positions (database)
  const [lectures, setLectures] = useState([]);
  const [positions, setPositions] = useState({});
  const [loadingLectures, setLoadingLectures] = useState(true);

  // the layout reads one module that lists the real lectures
  const course = useMemo(() => ({
    slug: apiCourse.slug,
    title: apiCourse.title,
    instructor: apiCourse.instructor,
    modules: [{ title: "Course lectures", lessons: lectures.map((l) => l.title) }],
    tools: [],
  }), [apiCourse, lectures]);

  // Active state
  const [activeModule, setActiveModule] = useState(0);
  const [activeLesson, setActiveLesson] = useState(0);
  const [activeTab, setActiveTab] = useState("overview");

  // Interactive tab states
  const [noteText, setNoteText] = useState("");
  const [lectureNotes, setLectureNotes] = useState([]);
  const [courseNotes, setCourseNotes] = useState([]);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingText, setEditingText] = useState("");
  const [qnaList, setQnaList] = useState([
    {
      id: 1,
      author: "Aman Verma",
      initials: "AV",
      avatarBg: "#0F766E",
      time: "2 days ago",
      question: `How do we handle state updates asynchronously in the next lessons? I am getting a slight lag in re-rendering.`,
      answers: [
        {
          author: "Bhavesh Joshi",
          role: "Instructor",
          initials: "BJ",
          avatarBg: "#10b981",
          text: `Hi Aman, in React, state updates are batched. In React 18, automatic batching is enabled by default. If you need immediate values, consider using useEffect or functional state updates.`,
          time: "1 day ago",
        },
      ],
    },
    {
      id: 2,
      author: "Meera Nair",
      initials: "MN",
      avatarBg: "#14B8A6",
      time: "5 days ago",
      question: `Can you explain the key difference between using standard routing vs nested routes in production-level architecture?`,
      answers: [],
    },
  ]);
  const [questionInput, setQuestionInput] = useState("");
  const [completedLessons, setCompletedLessons] = useState({});
  const [bookmarks, setBookmarks] = useState([]);
  const [reviewData, setReviewData] = useState({ ratingsAverage: 0, ratingsCount: 0, reviews: [], myReview: null });
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [resources, setResources] = useState([]);

  const videoRef = useRef(null);
  const lastSaveRef = useRef(0);
  const currentLectureRef = useRef(null);

  const currentLecture = lectures[activeLesson] || null;
  const currentLectureId = currentLecture ? currentLecture.id : null;
  const currentLessonTitle = currentLecture ? currentLecture.title : "No lectures yet";
  const activeVideoUrl = currentLecture?.videoUrl ? fileUrl(currentLecture.videoUrl) : "";
  const lectureBookmark = bookmarks.find(
    (b) => b.lectureId && String(b.courseId) === String(courseId) && String(b.lectureId) === String(currentLectureId),
  );

  // ----- load course content -----
  useEffect(() => {
    let alive = true;
    getMyCourseDetail(courseId)
      .then((r) => {
        if (!alive) return;
        const list = r.lectures || [];
        setLectures(list);
        setPositions(r.positions || {});
        setCompletedLessons(Object.fromEntries(list.map((l, i) => [`0-${i}`, !!l.completed])));
      })
      .catch((err) => { if (alive) toast.error(errorText(err, "Could not load lectures"), toastOpts); })
      .finally(() => { if (alive) setLoadingLectures(false); });
    return () => { alive = false; };
  }, [courseId]);

  const refreshBookmarks = useCallback(
    () => getBookmarks().then((r) => setBookmarks(r.bookmarks || [])).catch(() => {}),
    [],
  );
  useEffect(() => { refreshBookmarks(); }, [refreshBookmarks]);

  const refreshCourseNotes = useCallback(
    () => getCourseNotes(courseId).then((r) => setCourseNotes(r.notes || [])).catch(() => {}),
    [courseId],
  );
  useEffect(() => { refreshCourseNotes(); }, [refreshCourseNotes]);

  const refreshLectureNotes = useCallback(() => {
    if (!currentLectureId) return Promise.resolve();
    return getLectureNotes(courseId, currentLectureId)
      .then((r) => setLectureNotes(r.notes || []))
      .catch(() => setLectureNotes([]));
  }, [courseId, currentLectureId]);
  useEffect(() => {
    refreshLectureNotes();
  }, [refreshLectureNotes]);

  const refreshReviews = useCallback(() => getCourseReviews(courseId).then((r) => {
    setReviewData({
      ratingsAverage: r.ratingsAverage || 0,
      ratingsCount: r.ratingsCount || 0,
      reviews: r.reviews || [],
      myReview: r.myReview,
    });
    setReviewRating(r.myReview ? r.myReview.rating : 0);
    setReviewComment(r.myReview ? r.myReview.comment || "" : "");
  }).catch(() => {}), [courseId]);
  useEffect(() => { refreshReviews(); }, [refreshReviews]);

  useEffect(() => {
    getCourseResources(courseId)
      .then((r) => setResources(r.resources || []))
      .catch(() => setResources([]));
  }, [courseId]);

  // ----- video resume -----
  useEffect(() => { currentLectureRef.current = currentLecture; }, [currentLecture]);

  // saves the playback position at most every 5 seconds, or immediately when forced (pause, switch lesson, leave page)
  const saveNow = useCallback((force = false) => {
    const video = videoRef.current;
    const lecture = currentLectureRef.current;
    if (!video || !lecture || !video.duration || !isFinite(video.duration)) return;
    const now = Date.now();
    if (!force && now - lastSaveRef.current < 5000) return;
    lastSaveRef.current = now;
    const seconds = video.currentTime;
    const duration = video.duration;
    setPositions((p) => ({ ...p, [lecture.id]: { position: seconds, duration, lastWatchedAt: new Date().toISOString() } }));
    saveLecturePosition(courseId, lecture.id, { seconds, duration }).catch(() => {});
  }, [courseId]);

  useEffect(() => {
    const flush = () => saveNow(true);
    window.addEventListener("beforeunload", flush);
    return () => {
      flush();
      window.removeEventListener("beforeunload", flush);
    };
  }, [saveNow]);

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    const lecture = currentLectureRef.current;
    const saved = lecture ? positions[lecture.id]?.position || 0 : 0;
    if (video && saved > 5 && saved < video.duration - 10) {
      video.currentTime = saved;
      toast.info(`Resumed at ${formatTime(saved)}`, { autoClose: 2000, position: "bottom-left", theme: "dark" });
    }
  };

  // Flatten lessons to calculate progress
  const totalLessonsCount = course.modules.reduce(
    (acc, mod) => acc + mod.lessons.length,
    0,
  );
  const completedCount = Object.keys(completedLessons).filter(
    (key) => completedLessons[key],
  ).length;
  const progressPercent = Math.round((completedCount / totalLessonsCount) * 100) || 0;

  // Navigation handlers
  const handleLessonClick = (moduleIndex, lessonIndex) => {
    saveNow(true); // store the position of the lecture being left
    setNoteText("");
    setEditingNoteId(null);
    setActiveModule(moduleIndex);
    setActiveLesson(lessonIndex);

    // Smooth scroll to top of video
    window.scrollTo({ top: 0, behavior: "smooth" });

    toast.info(`Playing: ${lectures[lessonIndex]?.title || "Lecture"}`, toastOpts);
  };

  const toggleLessonCompletion = async (moduleIndex, lessonIndex, e) => {
    e.stopPropagation();
    const lecture = lectures[lessonIndex];
    if (!lecture) return;
    const key = `${moduleIndex}-${lessonIndex}`;
    const next = !completedLessons[key];
    setCompletedLessons((prev) => ({ ...prev, [key]: next })); // optimistic
    try {
      await completeLecture(courseId, lecture.id, next);
      if (next) toast.success("Lesson marked as completed", { autoClose: 1200, position: "bottom-left", theme: "dark" });
    } catch (err) {
      setCompletedLessons((prev) => ({ ...prev, [key]: !next }));
      toast.error(errorText(err, "Could not update progress"), toastOpts);
    }
  };

  const toggleLectureBookmark = async () => {
    if (!currentLecture) return;
    try {
      if (lectureBookmark) {
        await removeBookmark(lectureBookmark.id);
        toast.info("Bookmark removed", toastOpts);
      } else {
        await addBookmark({ courseId, lectureId: currentLecture.id });
        toast.success("Lecture bookmarked", toastOpts);
      }
      await refreshBookmarks();
    } catch (err) {
      toast.error(errorText(err, "Could not update bookmark"), toastOpts);
    }
  };

  const handleSaveNote = async () => {
    if (!noteText.trim() || !currentLectureId) return;
    try {
      await createLectureNote(courseId, currentLectureId, noteText);
      setNoteText("");
      await Promise.all([refreshLectureNotes(), refreshCourseNotes()]);
      toast.success("Note saved", toastOpts);
    } catch (err) {
      toast.error(errorText(err, "Could not save note"), toastOpts);
    }
  };

  const saveEditedNote = async (noteId) => {
    if (!editingText.trim()) return;
    try {
      await updateNote(noteId, editingText);
      setEditingNoteId(null);
      setEditingText("");
      await Promise.all([refreshLectureNotes(), refreshCourseNotes()]);
      toast.success("Note updated", toastOpts);
    } catch (err) {
      toast.error(errorText(err, "Could not update note"), toastOpts);
    }
  };

  const removeNote = async (noteId) => {
    if (!window.confirm("Delete this note?")) return;
    try {
      await deleteNote(noteId);
      await Promise.all([refreshLectureNotes(), refreshCourseNotes()]);
      toast.info("Note deleted", toastOpts);
    } catch (err) {
      toast.error(errorText(err, "Could not delete note"), toastOpts);
    }
  };

  const submitMyReview = async () => {
    if (!reviewRating) { toast.error("Choose a rating first", toastOpts); return; }
    try {
      await submitReview(courseId, { rating: reviewRating, comment: reviewComment });
      await refreshReviews();
      toast.success(reviewData.myReview ? "Review updated" : "Thanks for your review!", toastOpts);
    } catch (err) {
      toast.error(errorText(err, "Could not save review"), toastOpts);
    }
  };

  const removeMyReview = async () => {
    try {
      await deleteReview(courseId);
      await refreshReviews();
      toast.info("Review deleted", toastOpts);
    } catch (err) {
      toast.error(errorText(err, "Could not delete review"), toastOpts);
    }
  };

  const downloadFile = async (res) => {
    try {
      const blob = await downloadResource(res.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(errorText(err, "Download failed. You may not have access."), toastOpts);
    }
  };

  // Q&A demo threads are initialized in state above

  const handleAddQuestion = () => {
    if (!questionInput.trim()) return;

    const newQ = {
      id: Date.now(),
      author: "You",
      initials: "U",
      avatarBg: "#ec4899",
      time: "Just now",
      question: questionInput,
      answers: [],
    };

    setQnaList([newQ, ...qnaList]);
    setQuestionInput("");
    toast.success("Question posted successfully", {
      autoClose: 1500,
      position: "bottom-left",
      theme: "dark",
    });
  };


  return (
    <div
      style={{
        background: "var(--bg)",
        color: "var(--text)",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        fontFamily: "var(--font-sans)",
      }}
    >
      <ToastContainer limit={2} />

      {/* Embedded CSS styles */}
      <style>{`
        /* Webkit Scrollbar */
        ::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        ::-webkit-scrollbar-track {
          background: var(--surface-subtle);
        }
        ::-webkit-scrollbar-thumb {
          background: rgba(15, 23, 42, 0.18);
          border-radius: 4px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: rgba(15, 23, 42, 0.3);
        }

        .tab-btn {
          padding: 0.9rem 1.4rem;
          background: transparent;
          border: none;
          color: var(--muted);
          font-weight: 600;
          font-size: 0.9rem;
          cursor: pointer;
          position: relative;
          transition: all 0.25s ease;
        }
        .tab-btn:hover {
          color: var(--text);
        }
        .tab-btn.active {
          color: var(--primary);
        }
        .tab-btn.active::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 1.4rem;
          right: 1.4rem;
          height: 3px;
          background: var(--primary);
          border-radius: 99px;
        }

        .lesson-row {
          display: flex;
          align-items: center;
          gap: 0.8rem;
          padding: 0.85rem 1rem;
          border-radius: 12px;
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          margin-bottom: 0.35rem;
          border: 1px solid transparent;
        }
        .lesson-row:hover {
          background: var(--surface-subtle);
          border-color: var(--border);
        }
        .lesson-row.active {
          background: var(--primary-soft);
          border-color: rgba(15, 118, 110, 0.25);
        }
        
        .custom-checkbox {
          width: 18px;
          height: 18px;
          border-radius: 5px;
          border: 2px solid #CBD5E1;
          display: flex;
          align-items: center;
          justifyContent: center;
          transition: all 0.2s ease;
          flex-shrink: 0;
        }
        .custom-checkbox.checked {
          background: var(--primary);
          border-color: transparent;
        }
        
        .notes-textarea {
          width: 100%;
          min-height: 150px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 1rem;
          color: var(--text);
          font-family: inherit;
          font-size: 0.95rem;
          outline: none;
          resize: vertical;
          transition: all 0.25s ease;
        }
        .notes-textarea:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px var(--primary-soft);
          background: var(--surface);
        }

        .action-btn {
          background: linear-gradient(135deg, #0F766E, #14B8A6);
          color: #fff;
          border: none;
          padding: 0.75rem 1.5rem;
          border-radius: 10px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .action-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.35);
        }

        .qna-avatar {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          color: #fff;
          font-size: 0.85rem;
        }
      `}</style>

      {/* TOP HEADER */}
      <header
        className="lrn-header"
        style={{
          height: 68,
          background: "rgba(10, 10, 18, 0.85)",
          backdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 1.5rem",
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}
      >
        <div className="lrn-header-left" style={{ display: "flex", alignItems: "center", gap: "1.2rem" }}>
          <button
            className="lrn-back"
            onClick={() => navigate(`/course/${course.slug}`)}
            style={{
              background: "rgba(255, 255, 255, 0.04)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              color: "#a5b4fc",
              padding: "0.5rem 0.9rem",
              borderRadius: 10,
              cursor: "pointer",
              fontWeight: 600,
              fontSize: "0.85rem",
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              transition: "0.2s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(255, 255, 255, 0.08)";
              e.currentTarget.style.transform = "translateX(-2px)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "rgba(255, 255, 255, 0.04)";
              e.currentTarget.style.transform = "translateX(0)";
            }}
          >
            ← Back to Course
          </button>

          <div
            className="lrn-divider"
            style={{
              height: 20,
              width: 1,
              background: "rgba(255, 255, 255, 0.12)",
            }}
          />

          <div className="lrn-title-block">
            <h1
              className="lrn-title"
              style={{
                fontSize: "1rem",
                fontWeight: 800,
                color: "#fff",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                maxWidth: 400,
              }}
            >
              {course.title}
            </h1>
            <p style={{ fontSize: "0.75rem", color: "#8b87a8", marginTop: 2 }}>
              Instructor: {course.instructor}
            </p>
          </div>
        </div>

        {/* Course Progress Tracker */}
        <div
          className="lrn-progress"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "1rem",
            background: "rgba(255, 255, 255, 0.02)",
            border: "1px solid rgba(255, 255, 255, 0.05)",
            padding: "0.45rem 1rem",
            borderRadius: 12,
          }}
        >
          <div style={{ textAlign: "right" }}>
            <span style={{ fontSize: "0.75rem", color: "#8b87a8" }}>
              Your Progress:
            </span>
            <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#fff" }}>
              {completedCount} / {totalLessonsCount} Lessons ({progressPercent}%)
            </div>
          </div>
          <div
            style={{
              width: 100,
              height: 6,
              background: "rgba(255,255,255,0.06)",
              borderRadius: 3,
              overflow: "hidden",
              position: "relative",
            }}
          >
            <div
              style={{
                width: `${progressPercent}%`,
                height: "100%",
                background: "linear-gradient(90deg, #0F766E, #14B8A6)",
                borderRadius: 3,
                transition: "width 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
                boxShadow: "0 0 6px rgba(99, 102, 241, 0.6)",
              }}
            />
          </div>
        </div>
      </header>

      {/* CORE WORKSPACE */}
      <div className="lrn-workspace" style={{ flex: 1, display: "flex", position: "relative" }}>
        
        {/* LEFT WORKSPACE (VIDEO PLAYER + INFO TABS) */}
        <main className="lrn-main" style={{ flex: 1, padding: "1.5rem", overflowY: "auto", maxWidth: "calc(100% - 380px)" }}>
          
          {/* VIDEO STAGE */}
          <div
            className="lrn-video"
            style={{
              background: "rgba(10, 10, 20, 0.6)",
              borderRadius: 24,
              border: "1px solid rgba(255, 255, 255, 0.05)",
              overflow: "hidden",
              boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
              position: "relative",
              aspectRatio: "16/9",
              marginBottom: "1.5rem",
            }}
          >
            {activeVideoUrl ? (
              <video
                ref={videoRef}
                key={activeVideoUrl}
                src={activeVideoUrl}
                controls
                autoPlay
                muted
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={() => saveNow(false)}
                onPause={() => saveNow(true)}
                onEnded={() => saveNow(true)}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            ) : (
              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1rem", padding: "2rem", textAlign: "center", color: "#8b87a8" }}>
                {!loadingLectures && (
                  <div className="ev-player-art">
                    <KnowledgeScene
                      variant="screen"
                      aspect={1.1}
                      fallback={
                        <div className="ev-crop ev-player-crop">
                          <img src="/assets/eduverse/eduverse-course-player.png" alt="" width={674} height={435} loading="lazy" decoding="async" draggable="false" />
                        </div>
                      }
                    />
                  </div>
                )}
                <span>{loadingLectures ? "Loading lecture…" : lectures.length ? "This lecture has no video yet." : "No lectures have been published for this course yet."}</span>
              </div>
            )}
            {/* Ambient shadow glow overlay */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                boxShadow: "inset 0 0 40px rgba(0,0,0,0.8)",
                pointerEvents: "none",
              }}
            />
          </div>

          {/* ACTIVE LESSON SUBTITLE */}
          <div
            className="lrn-lesson-bar"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "2rem",
              background: "rgba(255, 255, 255, 0.02)",
              border: "1px solid rgba(255, 255, 255, 0.04)",
              borderRadius: 16,
              padding: "1.2rem 1.5rem",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "0.8rem",
                  color: "#818cf8",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Module {activeModule + 1} • Lesson {activeLesson + 1}
              </div>
              <h2
                style={{
                  fontSize: "1.25rem",
                  fontWeight: 800,
                  color: "#fff",
                  marginTop: 4,
                }}
              >
                {currentLessonTitle}
              </h2>
            </div>
            
            {/* Lecture bookmark */}
            <button
              onClick={toggleLectureBookmark}
              disabled={!currentLecture}
              style={{
                background: lectureBookmark ? "rgba(251,191,36,0.12)" : "rgba(255,255,255,0.03)",
                border: lectureBookmark ? "1px solid rgba(251,191,36,0.3)" : "1px solid rgba(255,255,255,0.08)",
                color: lectureBookmark ? "#fbbf24" : "#c4c1da",
                padding: "0.6rem 1.2rem",
                borderRadius: 12,
                cursor: currentLecture ? "pointer" : "not-allowed",
                fontWeight: 600,
                fontSize: "0.85rem",
                fontFamily: "inherit",
                transition: "0.2s",
                marginRight: 8,
              }}
            >
              {lectureBookmark ? "★ Bookmarked" : "☆ Bookmark lecture"}
            </button>

            {/* Interactive Toggle Completion button */}
            <button
              className="lrn-complete-btn"
              onClick={(e) => toggleLessonCompletion(activeModule, activeLesson, e)}
              style={{
                background: completedLessons[`${activeModule}-${activeLesson}`]
                  ? "rgba(16, 185, 129, 0.12)"
                  : "rgba(255,255,255,0.03)",
                border: completedLessons[`${activeModule}-${activeLesson}`]
                  ? "1px solid rgba(16, 185, 129, 0.3)"
                  : "1px solid rgba(255,255,255,0.08)",
                color: completedLessons[`${activeModule}-${activeLesson}`]
                  ? "#10b981"
                  : "#a5b4fc",
                padding: "0.6rem 1.2rem",
                borderRadius: 12,
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "0.85rem",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                transition: "0.2s",
              }}
            >
              <span>{completedLessons[`${activeModule}-${activeLesson}`] ? "✓ Completed" : "Mark as Complete"}</span>
            </button>
          </div>

          {/* TAB BAR */}
          <div
            className="lrn-tabs"
            style={{
              borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
              display: "flex",
              gap: "0.5rem",
              marginBottom: "1.5rem",
            }}
          >
            {[
              { id: "overview", label: "Overview" },
              { id: "qna", label: "Discussion Forum (Q&A)" },
              { id: "notes", label: "My Notes" },
              { id: "reviews", label: "Reviews" },
              { id: "resources", label: "Resources" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`tab-btn ${activeTab === tab.id ? "active" : ""}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB BODY CONTROLLER */}
          <div
            className="lrn-tab-body"
            style={{
              background: "rgba(255, 255, 255, 0.02)",
              border: "1px solid rgba(255, 255, 255, 0.05)",
              borderRadius: 20,
              padding: "2rem",
              minHeight: 250,
            }}
          >
            {/* OVERVIEW TAB */}
            {activeTab === "overview" && (
              <div>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "1rem" }}>
                  About this Lesson
                </h3>
                <p style={{ color: "#a5b4fc", lineHeight: 1.8, fontSize: "0.95rem" }}>
                  In this module session, we delve into production-grade practices, exploring how {currentLessonTitle} acts as a key element of the {course.title} architecture. You will examine the core concepts, patterns, and modern tooling processes.
                </p>
                
                <h4 style={{ fontSize: "1rem", fontWeight: 700, marginTop: "2rem", marginBottom: "0.8rem", color: "#fff" }}>
                  Key takeaways:
                </h4>
                <ul style={{ display: "flex", flexDirection: "column", gap: "0.6rem", paddingLeft: "1.2rem", color: "#8b87a8", fontSize: "0.9rem" }}>
                  <li>Understand architectural flow and core modules setup.</li>
                  <li>Develop efficient design patterns for scaling layouts.</li>
                  <li>Optimize response speeds and lifecycle behaviors.</li>
                  <li>Write standard code conforming to clean development architectures.</li>
                </ul>

                <h4 style={{ fontSize: "1rem", fontWeight: 700, marginTop: "2rem", marginBottom: "0.8rem", color: "#fff" }}>
                  Technologies used:
                </h4>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
                  {course.tools.map((tool) => (
                    <span
                      key={tool}
                      style={{
                        padding: "0.4rem 0.8rem",
                        background: "rgba(15, 118, 110, 0.1)",
                        border: "1px solid rgba(99, 102, 241, 0.2)",
                        color: "#a5b4fc",
                        borderRadius: 8,
                        fontSize: "0.8rem",
                        fontWeight: 600,
                      }}
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Q&A TAB */}
            {activeTab === "qna" && (
              <div>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "1.5rem" }}>
                  Course Discussion Forum
                </h3>

                {/* POST NEW QUESTION */}
                <div
                  style={{
                    display: "flex",
                    gap: "1rem",
                    marginBottom: "2rem",
                    alignItems: "flex-start",
                  }}
                >
                  <div className="qna-avatar" style={{ background: "#ec4899", width: 40, height: 40 }}>
                    U
                  </div>
                  <div style={{ flex: 1 }}>
                    <textarea
                      placeholder="Ask a technical question about this lesson..."
                      value={questionInput}
                      onChange={(e) => setQuestionInput(e.target.value)}
                      style={{
                        width: "100%",
                        height: 70,
                        background: "var(--surface)",
                        border: "1px solid var(--border)",
                        borderRadius: 12,
                        padding: "0.8rem",
                        color: "var(--text)",
                        outline: "none",
                        fontFamily: "inherit",
                        resize: "none",
                        fontSize: "0.9rem",
                      }}
                    />
                    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.6rem" }}>
                      <button onClick={handleAddQuestion} className="action-btn" style={{ padding: "0.5rem 1.2rem", fontSize: "0.85rem" }}>
                        Post Question
                      </button>
                    </div>
                  </div>
                </div>

                {/* Q&A THREADS LIST */}
                <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  {qnaList.map((q) => (
                    <div
                      key={q.id}
                      style={{
                        background: "rgba(255, 255, 255, 0.01)",
                        border: "1px solid rgba(255, 255, 255, 0.04)",
                        borderRadius: 16,
                        padding: "1.2rem",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.6rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                          <div className="qna-avatar" style={{ background: q.avatarBg }}>
                            {q.initials}
                          </div>
                          <div>
                            <span style={{ fontSize: "0.9rem", fontWeight: 700, color: "#fff" }}>
                              {q.author}
                            </span>
                            <span style={{ fontSize: "0.75rem", color: "#8b87a8", marginLeft: "0.6rem" }}>
                              {q.time}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <p className="lrn-indent" style={{ color: "#c4c1da", fontSize: "0.9rem", lineHeight: 1.6, paddingLeft: "3rem" }}>
                        {q.question}
                      </p>

                      {/* ANSWERS */}
                      {q.answers.length > 0 && (
                        <div
                          className="lrn-indent"
                          style={{
                            marginTop: "1.2rem",
                            borderTop: "1px solid rgba(255, 255, 255, 0.05)",
                            paddingTop: "1rem",
                            paddingLeft: "3rem",
                          }}
                        >
                          {q.answers.map((a, idx) => (
                            <div key={idx} style={{ display: "flex", gap: "0.8rem", alignItems: "flex-start" }}>
                              <div className="qna-avatar" style={{ background: a.avatarBg, width: 30, height: 30, fontSize: "0.75rem" }}>
                                {a.initials}
                              </div>
                              <div style={{ background: "rgba(255, 255, 255, 0.02)", border: "1px solid rgba(255, 255, 255, 0.04)", padding: "0.8rem 1rem", borderRadius: 12, flex: 1 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.3rem" }}>
                                  <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#fff" }}>
                                    {a.author}{" "}
                                    <span style={{ fontSize: "0.75rem", color: "#10b981", background: "rgba(16, 185, 129, 0.12)", padding: "0.15rem 0.4rem", borderRadius: 6, marginLeft: "0.4rem", fontWeight: 600 }}>
                                      {a.role}
                                    </span>
                                  </span>
                                  <span style={{ fontSize: "0.75rem", color: "#8b87a8" }}>
                                    {a.time}
                                  </span>
                                </div>
                                <p style={{ color: "#c4c1da", fontSize: "0.85rem", lineHeight: 1.5 }}>
                                  {a.text}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* NOTES TAB */}
            {activeTab === "notes" && (
              <div>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "0.4rem" }}>My notes</h3>
                <p style={{ color: "#8b87a8", fontSize: "0.85rem", marginBottom: "1rem" }}>
                  Only you can see these notes. Current lecture: {currentLessonTitle}
                </p>
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  maxLength={5000}
                  placeholder="Write a note for this lecture…"
                  disabled={!currentLecture}
                  style={textareaStyle}
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.6rem", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ color: "#6b7280", fontSize: "0.75rem" }}>{noteText.length}/5000</span>
                  <button onClick={handleSaveNote} className="action-btn" disabled={!noteText.trim() || !currentLecture}>
                    Save note
                  </button>
                </div>

                <div style={{ marginTop: "1.5rem", display: "flex", flexDirection: "column", gap: "0.7rem" }}>
                  {lectureNotes.length === 0 && (
                    <p style={{ color: "#6b7280", fontSize: "0.85rem" }}>No notes for this lecture yet.</p>
                  )}
                  {lectureNotes.map((n) => (
                    <div key={n.id} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: "0.9rem" }}>
                      {editingNoteId === n.id ? (
                        <>
                          <textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} maxLength={5000} style={textareaStyle} />
                          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                            <button className="action-btn" onClick={() => saveEditedNote(n.id)}>Save</button>
                            <button style={smallBtn} onClick={() => setEditingNoteId(null)}>Cancel</button>
                          </div>
                        </>
                      ) : (
                        <>
                          <p style={{ whiteSpace: "pre-wrap", color: "#e5e7eb", fontSize: "0.9rem", lineHeight: 1.6, margin: 0 }}>{n.content}</p>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8, gap: 8, flexWrap: "wrap" }}>
                            <span style={{ color: "#6b7280", fontSize: "0.72rem" }}>{new Date(n.createdAt).toLocaleString()}</span>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button style={smallBtn} onClick={() => { setEditingNoteId(n.id); setEditingText(n.content); }}>Edit</button>
                              <button style={{ ...smallBtn, color: "#f87171" }} onClick={() => removeNote(n.id)}>Delete</button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>

                {courseNotes.length > 0 && (
                  <div style={{ marginTop: "2rem" }}>
                    <h4 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.8rem" }}>All your notes in this course</h4>
                    {courseNotes.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          const idx = lectures.findIndex((l) => String(l.id) === String(n.lectureId));
                          if (idx >= 0) handleLessonClick(0, idx);
                        }}
                        style={{ display: "block", width: "100%", textAlign: "left", background: "transparent", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10, padding: "0.7rem 0.9rem", marginBottom: "0.5rem", color: "#c4c1da", cursor: "pointer", fontFamily: "inherit" }}
                      >
                        <div style={{ fontSize: "0.75rem", color: "#818cf8", fontWeight: 600, marginBottom: 4 }}>{n.lectureTitle}</div>
                        <div style={{ fontSize: "0.85rem", whiteSpace: "pre-wrap" }}>
                          {n.content.length > 160 ? `${n.content.slice(0, 160)}…` : n.content}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "reviews" && (
              <div>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "0.4rem" }}>Ratings & reviews</h3>
                <p style={{ color: "#8b87a8", fontSize: "0.85rem", marginBottom: "1.2rem" }}>
                  {reviewData.ratingsCount
                    ? `★ ${Number(reviewData.ratingsAverage).toFixed(1)} average from ${reviewData.ratingsCount} review${reviewData.ratingsCount === 1 ? "" : "s"}`
                    : "No reviews yet. Be the first to share your experience."}
                </p>

                <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, padding: "1.1rem", marginBottom: "1.5rem" }}>
                  <div style={{ fontWeight: 700, marginBottom: 8, fontSize: "0.9rem" }}>
                    {reviewData.myReview ? "Update your review" : "Rate this course"}
                  </div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        onClick={() => setReviewRating(n)}
                        aria-label={`${n} star${n > 1 ? "s" : ""}`}
                        style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1.6rem", lineHeight: 1, color: n <= reviewRating ? "#fbbf24" : "#374151", padding: 0 }}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    maxLength={1000}
                    placeholder="What did you like? What could be better?"
                    style={textareaStyle}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, gap: 10, flexWrap: "wrap" }}>
                    <span style={{ color: "#6b7280", fontSize: "0.75rem" }}>{reviewComment.length}/1000</span>
                    <div style={{ display: "flex", gap: 8 }}>
                      {reviewData.myReview && (
                        <button style={{ ...smallBtn, color: "#f87171" }} onClick={removeMyReview}>Delete review</button>
                      )}
                      <button className="action-btn" onClick={submitMyReview} disabled={!reviewRating}>
                        {reviewData.myReview ? "Update review" : "Submit review"}
                      </button>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
                  {reviewData.reviews.map((r) => (
                    <div key={r.id} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: "0.9rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                        <strong style={{ fontSize: "0.9rem" }}>{r.author}</strong>
                        <span style={{ color: "#fbbf24", fontSize: "0.85rem" }}>
                          {"★".repeat(r.rating)}
                          <span style={{ color: "#374151" }}>{"★".repeat(5 - r.rating)}</span>
                        </span>
                      </div>
                      {r.comment && (
                        <p style={{ color: "#c4c1da", fontSize: "0.88rem", lineHeight: 1.6, margin: "0.5rem 0 0", whiteSpace: "pre-wrap" }}>{r.comment}</p>
                      )}
                      <div style={{ color: "#6b7280", fontSize: "0.72rem", marginTop: 6 }}>{new Date(r.createdAt).toLocaleDateString()}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "resources" && (
              <div>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "0.4rem" }}>Course resources</h3>
                <p style={{ color: "#8b87a8", fontSize: "0.85rem", marginBottom: "1.5rem" }}>
                  Downloads are available to enrolled students.
                </p>
                {resources.length === 0 ? (
                  <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>Your instructor has not added any resources yet.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.8rem" }}>
                    {resources.map((res) => (
                      <div key={res.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "1rem 1.2rem", background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 14, flexWrap: "wrap" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.8rem", minWidth: 0 }}>
                          <span style={{ fontSize: "1.2rem" }}>📄</span>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "#fff" }}>{res.title}</div>
                            {res.description && <div style={{ fontSize: "0.8rem", color: "#8b87a8", marginTop: 2 }}>{res.description}</div>}
                            <span style={{ fontSize: "0.72rem", color: "#818cf8", fontWeight: 600, wordBreak: "break-all" }}>{res.fileName}</span>
                          </div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: "0.8rem", color: "#8b87a8", background: "rgba(255,255,255,0.05)", padding: "0.25rem 0.65rem", borderRadius: 8 }}>
                            {formatSize(res.size)}
                          </span>
                          <button className="action-btn" onClick={() => downloadFile(res)}>Download</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* RIGHT ACCORDION SIDEBAR (COURSE OUTLINE) */}
        <aside
          className="lrn-aside"
          style={{
            width: 380,
            borderLeft: "1px solid rgba(255, 255, 255, 0.06)",
            background: "rgba(10, 10, 18, 0.45)",
            backdropFilter: "blur(20px)",
            display: "flex",
            flexDirection: "column",
            position: "sticky",
            top: 68,
            height: "calc(100vh - 68px)",
            overflowY: "auto",
          }}
        >
          {/* SIDEBAR TITLE */}
          <div
            style={{
              padding: "1.5rem",
              borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
              background: "rgba(0,0,0,0.15)",
            }}
          >
            <h3 style={{ fontSize: "1rem", fontWeight: 800, color: "#fff" }}>
              Course Outline
            </h3>
            <p style={{ fontSize: "0.75rem", color: "#8b87a8", marginTop: 4 }}>
              Click on lessons to play. Track and check off your progress.
            </p>
          </div>

          {/* ACCORDION MODULES LIST */}
          <div style={{ flex: 1, padding: "1rem" }}>
            {course.modules.map((module, mIdx) => {
              const isActiveMod = activeModule === mIdx;

              return (
                <div
                  key={mIdx}
                  style={{
                    background: "rgba(255, 255, 255, 0.02)",
                    border: "1px solid rgba(255, 255, 255, 0.04)",
                    borderRadius: 16,
                    marginBottom: "0.75rem",
                    overflow: "hidden",
                    transition: "0.3s",
                  }}
                >
                  {/* MODULE ROW */}
                  <div
                    style={{
                      padding: "1rem 1.2rem",
                      background: isActiveMod ? "rgba(255,255,255,0.03)" : "transparent",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderBottom: isActiveMod ? "1px solid rgba(255, 255, 255, 0.04)" : "none",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: "0.75rem",
                          color: "#818cf8",
                          fontWeight: 700,
                          textTransform: "uppercase",
                        }}
                      >
                        Module {mIdx + 1}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: "0.9rem", color: "#fff", marginTop: 2 }}>
                        {module.title}
                      </div>
                    </div>
                    
                    <span style={{ fontSize: "0.75rem", color: "#8b87a8", background: "rgba(255,255,255,0.04)", padding: "0.2rem 0.5rem", borderRadius: 6 }}>
                      {module.lessons.length} Lessons
                    </span>
                  </div>

                  {/* LESSONS LIST FOR THIS MODULE */}
                  <div style={{ padding: "0.6rem" }}>
                    {module.lessons.map((lesson, lIdx) => {
                      const isActiveLesson = activeModule === mIdx && activeLesson === lIdx;
                      const isChecked = !!completedLessons[`${mIdx}-${lIdx}`];

                      return (
                        <div
                          key={lIdx}
                          onClick={() => handleLessonClick(mIdx, lIdx)}
                          className={`lesson-row ${isActiveLesson ? "active" : ""}`}
                        >
                          {/* CHECKBOX */}
                          <div
                            onClick={(e) => toggleLessonCompletion(mIdx, lIdx, e)}
                            className={`custom-checkbox ${isChecked ? "checked" : ""}`}
                          >
                            {isChecked && <span style={{ color: "#fff", fontSize: "0.65rem", fontWeight: 900 }}>✓</span>}
                          </div>

                          {/* LESSON TITLE */}
                          <div style={{ flex: 1 }}>
                            <div
                              style={{
                                fontSize: "0.85rem",
                                fontWeight: isActiveLesson ? 700 : 500,
                                color: isActiveLesson ? "#fff" : "#c4c1da",
                                lineHeight: 1.4,
                              }}
                            >
                              {lesson}
                            </div>
                            
                            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginTop: 4 }}>
                              <span style={{ fontSize: "0.7rem", color: "#6b7280" }}>
                                {lectures[lIdx]?.videoUrl ? "🎥 Video" : "📄 Lecture"}
                              </span>
                              {isActiveLesson && (
                                <span style={{ fontSize: "0.65rem", color: "#818cf8", background: "rgba(129, 140, 248, 0.15)", padding: "0.1rem 0.35rem", borderRadius: 4, fontWeight: 700 }}>
                                  NOW PLAYING
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

      </div>
    </div>
  );
}

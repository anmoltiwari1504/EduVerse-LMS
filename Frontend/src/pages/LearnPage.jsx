import { useEffect, useMemo, useState, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { courseData } from "../data/courseData";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { getCourseAccessBySlug } from "../services/paymentService";

// Only students who bought the course can open the lessons.
// Everyone else is sent back to the course page to purchase it.
export default function LearnPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const course = useMemo(() => courseData.find((item) => item.slug === slug), [slug]);
  const [status, setStatus] = useState("checking"); // checking | allowed | denied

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
          alert("Purchase this course to start learning.");
          navigate(`/course/${slug}`, { replace: true });
        }
      })
      .catch(() => {
        if (!alive) return;
        setStatus("denied");
        alert("Could not verify your enrollment. Please log in and try again.");
        navigate(`/course/${slug}`, { replace: true });
      });
    return () => { alive = false; };
  }, [course, slug, navigate]);

  if (!course) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a12", color: "#8b87a8" }}>
        Course not found. <Link to="/courses" style={{ marginLeft: 6, color: "#a5b4fc" }}>Browse courses</Link>
      </div>
    );
  }

  if (status !== "allowed") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a12", color: "#8b87a8" }}>
        Checking your access…
      </div>
    );
  }

  return <LearnContent />;
}

function LearnContent() {
  const { slug } = useParams();
  const navigate = useNavigate();

  // Find course
  const course = useMemo(
    () => courseData.find((item) => item.slug === slug),
    [slug],
  );

  // Active state
  const [activeModule, setActiveModule] = useState(0);
  const [activeLesson, setActiveLesson] = useState(0);
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Interactive Tab States
  const [noteText, setNoteText] = useState("");
  const [savedNotes, setSavedNotes] = useState({});
  const [qnaList, setQnaList] = useState([]);
  const [questionInput, setQuestionInput] = useState("");
  const [completedLessons, setCompletedLessons] = useState({});

  // Refs for animation
  const videoRef = useRef(null);

  // Set initial data
  useEffect(() => {
    if (!course) return;

    // Load completed lessons from localStorage
    const savedProgress = localStorage.getItem(`progress_${course.slug}`);
    if (savedProgress) {
      setCompletedLessons(JSON.parse(savedProgress));
    }

    // Load saved notes from localStorage
    const savedNotesData = localStorage.getItem(`notes_${course.slug}`);
    if (savedNotesData) {
      setSavedNotes(JSON.parse(savedNotesData));
    }

    // Mock initial Q&A discussions
    setQnaList([
      {
        id: 1,
        author: "Aman Verma",
        initials: "AV",
        avatarBg: "#4f46e5",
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
        avatarBg: "#7c3aed",
        time: "5 days ago",
        question: `Can you explain the key difference between using standard routing vs nested routes in production-level architecture?`,
        answers: [],
      },
    ]);
  }, [course]);

  if (!course) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a12",
          color: "#fff",
        }}
      >
        Course not found.
      </div>
    );
  }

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
    setActiveModule(moduleIndex);
    setActiveLesson(lessonIndex);

    // Reset notes input to existing note or blank
    const noteKey = `${moduleIndex}-${lessonIndex}`;
    setNoteText(savedNotes[noteKey] || "");

    // Smooth scroll to top of video
    window.scrollTo({ top: 0, behavior: "smooth" });

    // Toast check
    toast.info(`Playing: ${course.modules[moduleIndex].lessons[lessonIndex]}`, {
      autoClose: 1500,
      position: "bottom-left",
      theme: "dark",
    });
  };

  const toggleLessonCompletion = (moduleIndex, lessonIndex, e) => {
    e.stopPropagation();
    const key = `${moduleIndex}-${lessonIndex}`;
    const updated = {
      ...completedLessons,
      [key]: !completedLessons[key],
    };
    setCompletedLessons(updated);
    localStorage.setItem(`progress_${course.slug}`, JSON.stringify(updated));

    if (updated[key]) {
      toast.success("Lesson marked as completed", {
        autoClose: 1200,
        position: "bottom-left",
        theme: "dark",
      });
    }
  };

  const handleSaveNote = () => {
    if (!noteText.trim()) return;

    const noteKey = `${activeModule}-${activeLesson}`;
    const updatedNotes = {
      ...savedNotes,
      [noteKey]: noteText,
    };
    setSavedNotes(updatedNotes);
    localStorage.setItem(`notes_${course.slug}`, JSON.stringify(updatedNotes));

    toast.success("Note saved for this lesson", {
      autoClose: 1500,
      position: "bottom-left",
      theme: "dark",
    });
  };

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

  const currentLessonTitle = course.modules[activeModule].lessons[activeLesson];

  // Mock videos based on module for visual variety
  const videoUrls = [
    "https://assets.mixkit.co/videos/preview/mixkit-software-developer-working-on-his-computer-34287-large.mp4",
    "https://assets.mixkit.co/videos/preview/mixkit-coding-screen-of-a-computer-monitor-31899-large.mp4",
    "https://assets.mixkit.co/videos/preview/mixkit-hand-of-a-developer-typing-on-a-keyboard-34288-large.mp4",
  ];
  const activeVideoUrl = videoUrls[(activeModule + activeLesson) % videoUrls.length];

  return (
    <div
      style={{
        background: "#08080f",
        color: "#f1f0ff",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        fontFamily: "'DM Sans', sans-serif",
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
          background: rgba(255, 255, 255, 0.02);
        }
        ::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.12);
          border-radius: 4px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.25);
        }

        .tab-btn {
          padding: 0.9rem 1.4rem;
          background: transparent;
          border: none;
          color: #94a3b8;
          font-weight: 600;
          font-size: 0.9rem;
          cursor: pointer;
          position: relative;
          transition: all 0.25s ease;
        }
        .tab-btn:hover {
          color: #f1f0ff;
        }
        .tab-btn.active {
          color: #818cf8;
        }
        .tab-btn.active::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 1.4rem;
          right: 1.4rem;
          height: 3px;
          background: linear-gradient(90deg, #4f46e5, #7c3aed);
          border-radius: 99px;
          box-shadow: 0 0 10px rgba(99, 102, 241, 0.5);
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
          background: rgba(255, 255, 255, 0.03);
          border-color: rgba(255, 255, 255, 0.05);
        }
        .lesson-row.active {
          background: linear-gradient(135deg, rgba(79, 70, 229, 0.15), rgba(124, 58, 237, 0.08));
          border-color: rgba(99, 102, 241, 0.25);
          box-shadow: inset 0 0 15px rgba(99, 102, 241, 0.05);
        }
        
        .custom-checkbox {
          width: 18px;
          height: 18px;
          border-radius: 5px;
          border: 2px solid #3e3b56;
          display: flex;
          align-items: center;
          justifyContent: center;
          transition: all 0.2s ease;
          flex-shrink: 0;
        }
        .custom-checkbox.checked {
          background: linear-gradient(135deg, #4f46e5, #7c3aed);
          border-color: transparent;
          box-shadow: 0 0 8px rgba(99, 102, 241, 0.4);
        }
        
        .notes-textarea {
          width: 100%;
          min-height: 150px;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 14px;
          padding: 1rem;
          color: #f1f0ff;
          font-family: inherit;
          font-size: 0.95rem;
          outline: none;
          resize: vertical;
          transition: all 0.25s ease;
        }
        .notes-textarea:focus {
          border-color: rgba(99, 102, 241, 0.5);
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
          background: rgba(255, 255, 255, 0.03);
        }

        .action-btn {
          background: linear-gradient(135deg, #4f46e5, #7c3aed);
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
                background: "linear-gradient(90deg, #4f46e5, #7c3aed)",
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
            <video
              ref={videoRef}
              key={activeVideoUrl}
              src={activeVideoUrl}
              controls
              autoPlay
              muted
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />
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
                        background: "rgba(79, 70, 229, 0.1)",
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
                        background: "rgba(255, 255, 255, 0.02)",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                        borderRadius: 12,
                        padding: "0.8rem",
                        color: "#f1f0ff",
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
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "0.5rem" }}>
                  My Private Notes
                </h3>
                <p style={{ color: "#8b87a8", fontSize: "0.85rem", marginBottom: "1.5rem" }}>
                  Write down thoughts, code snippets, or key pointers for this lesson. Saved notes will persist in your local storage.
                </p>

                <textarea
                  className="notes-textarea"
                  placeholder="Start typing your study notes here..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
                
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1rem" }}>
                  <button onClick={handleSaveNote} className="action-btn">
                    Save Note
                  </button>
                </div>

                {/* SHOW SAVED NOTES */}
                {Object.keys(savedNotes).length > 0 && (
                  <div style={{ marginTop: "2rem", borderTop: "1px solid rgba(255, 255, 255, 0.05)", paddingTop: "1.5rem" }}>
                    <h4 style={{ fontSize: "0.95rem", fontWeight: 700, color: "#fff", marginBottom: "1rem" }}>
                      Your saved notes from other lessons:
                    </h4>
                    
                    <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                      {Object.keys(savedNotes).map((key) => {
                        const [mIdx, lIdx] = key.split("-");
                        const lessonName = course.modules[Number(mIdx)].lessons[Number(lIdx)];
                        // Don't show currently active note in the grid to avoid confusion
                        if (Number(mIdx) === activeModule && Number(lIdx) === activeLesson) return null;

                        return (
                          <div
                            key={key}
                            onClick={() => handleLessonClick(Number(mIdx), Number(lIdx))}
                            style={{
                              background: "rgba(255, 255, 255, 0.01)",
                              border: "1px solid rgba(255, 255, 255, 0.04)",
                              borderRadius: 14,
                              padding: "1rem",
                              cursor: "pointer",
                              transition: "0.2s",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = "rgba(99, 102, 241, 0.2)";
                              e.currentTarget.style.background = "rgba(99, 102, 241, 0.02)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.04)";
                              e.currentTarget.style.background = "rgba(255, 255, 255, 0.01)";
                            }}
                          >
                            <div style={{ fontSize: "0.75rem", color: "#818cf8", fontWeight: 700 }}>
                              Module {Number(mIdx) + 1} • Lesson {Number(lIdx) + 1}
                            </div>
                            <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#fff", margin: "0.2rem 0 0.5rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {lessonName}
                            </div>
                            <p style={{ fontSize: "0.8rem", color: "#8b87a8", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", lineHeight: 1.4 }}>
                              {savedNotes[key]}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* RESOURCES TAB */}
            {activeTab === "resources" && (
              <div>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "1rem" }}>
                  Downloadable Attachments & Links
                </h3>
                <p style={{ color: "#8b87a8", fontSize: "0.85rem", marginBottom: "1.5rem" }}>
                  Use these premium assets to speed up your learning curve and complete the projects.
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.8rem" }}>
                  {[
                    { label: "Lesson Source Code (GitHub Repo)", size: "Link", type: "GitHub", url: "https://github.com" },
                    { label: "Module Slidedeck & Presentation (PDF)", size: "8.4 MB", type: "PDF", url: "#" },
                    { label: "Architecture Layout Sheet (PNG)", size: "2.1 MB", type: "Attachment", url: "#" },
                    { label: "Cheatsheet & Syntax Guide (Markdown)", size: "240 KB", type: "Doc", url: "#" },
                  ].map((res, idx) => (
                    <a
                      key={idx}
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "1rem 1.2rem",
                        background: "rgba(255, 255, 255, 0.01)",
                        border: "1px solid rgba(255, 255, 255, 0.04)",
                        borderRadius: 14,
                        textDecoration: "none",
                        color: "inherit",
                        transition: "all 0.2s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = "rgba(99, 102, 241, 0.25)";
                        e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.04)";
                        e.currentTarget.style.background = "rgba(255, 255, 255, 0.01)";
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.8rem" }}>
                        <span style={{ fontSize: "1.2rem" }}>
                          {res.type === "GitHub" ? "💻" : res.type === "PDF" ? "📕" : "📁"}
                        </span>
                        <div>
                          <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "#fff" }}>
                            {res.label}
                          </div>
                          <span style={{ fontSize: "0.75rem", color: "#818cf8", fontWeight: 600 }}>
                            {res.type}
                          </span>
                        </div>
                      </div>
                      <span style={{ fontSize: "0.8rem", color: "#8b87a8", background: "rgba(255,255,255,0.05)", padding: "0.25rem 0.65rem", borderRadius: 8 }}>
                        {res.size}
                      </span>
                    </a>
                  ))}
                </div>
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
                                🎥 10 mins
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

import { useCallback, useEffect, useRef, useState } from "react";
import { T, Btn, PageHeader } from "./ui";
import { getMyCourses } from "../../services/studentService";
import {
  createTutorConversation,
  deleteTutorConversation,
  getAiStatus,
  getTutorConversation,
  listCourseAiDocuments,
  listTutorConversations,
  renameTutorConversation,
  streamTutorMessage,
} from "../../services/aiService";
import { AiErrorState, AiSourceReferences, AiUsageBadge } from "../../components/ai/AiComponents";
import "../../styles/eduverse-visuals.css";
import KnowledgeScene from "../../components/three/KnowledgeScene";

const MODES = [
  { id: "default", label: "Standard" },
  { id: "simple", label: "Simple" },
  { id: "examples", label: "With Examples" },
  { id: "step_by_step", label: "Step-by-Step" },
  { id: "hinglish", label: "Hinglish" },
];

const STARTERS = [
  "Explain recursion in simple words with an example.",
  "Difference between REST API and GraphQL step by step.",
  "Mujhe async/await Hinglish mein samjhao.",
  "Give me 3 practice concepts to master closures in JavaScript.",
];

export default function AiTutor() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [mode, setMode] = useState("default");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [error, setError] = useState("");
  const [usage, setUsage] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [useCourseDocs, setUseCourseDocs] = useState(true);
  const [indexedDocs, setIndexedDocs] = useState([]);

  const bottomRef = useRef(null);
  const abortRef = useRef(null);

  const loadInitial = useCallback(async () => {
    if (!localStorage.getItem("token")) {
      setLoadingList(false);
      setError("Please sign in to use AI Tutor.");
      return;
    }
    setLoadingList(true);
    try {
      const [convRes, courseRes, statusRes] = await Promise.all([
        listTutorConversations(),
        getMyCourses().catch(() => ({ courses: [] })),
        getAiStatus().catch(() => null),
      ]);
      const list = convRes.conversations || [];
      setConversations(list);
      setCourses(courseRes.courses || []);
      if (statusRes?.usage) setUsage(statusRes.usage);
      if (list.length > 0) {
        setActiveId(list[0]._id);
      }
    } catch (err) {
      setError(
        err?.response?.status === 401
          ? "Your session has expired. Please log in again."
          : err?.response?.data?.message || "Could not load AI Tutor."
      );
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
    return () => abortRef.current?.abort();
  }, [loadInitial]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let alive = true;
    setLoadingChat(true);
    setError("");
    getTutorConversation(activeId)
      .then((res) => {
        if (!alive) return;
        const conv = res.conversation;
        setMessages(conv?.messages || []);
        setCourseId(conv?.courseId?._id || "");
      })
      .catch((err) => {
        if (alive) setError(err?.response?.data?.message || "Failed to load conversation.");
      })
      .finally(() => {
        if (alive) setLoadingChat(false);
      });
    return () => { alive = false; };
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  useEffect(() => {
    if (!courseId) {
      setIndexedDocs([]);
      return;
    }
    let alive = true;
    listCourseAiDocuments(courseId)
      .then((res) => { if (alive) setIndexedDocs(res.documents || []); })
      .catch(() => { if (alive) setIndexedDocs([]); });
    return () => { alive = false; };
  }, [courseId]);

  const handleNewConversation = async () => {
    if (sending) return;
    if (!localStorage.getItem("token")) {
      setError("Please sign in to start a conversation.");
      return;
    }
    setError("");
    try {
      const res = await createTutorConversation({ courseId: courseId || null });
      const created = res.conversation;
      setConversations((prev) => [created, ...prev]);
      setActiveId(created._id);
      setMessages([]);
      setSidebarOpen(false);
    } catch (err) {
      setError(
        err?.response?.status === 401
          ? "Your session has expired. Please log in again."
          : err?.response?.data?.message || "Could not create conversation."
      );
    }
  };

  const handleDeleteConversation = async (id, e) => {
    e.stopPropagation();
    if (sending) return;
    try {
      await deleteTutorConversation(id);
      setConversations((prev) => {
        const next = prev.filter((c) => c._id !== id);
        if (activeId === id) {
          setActiveId(next[0]?._id || null);
          setMessages([]);
        }
        return next;
      });
    } catch (err) {
      setError(err?.response?.data?.message || "Could not delete conversation.");
    }
  };

  const startRename = (conv, e) => {
    e.stopPropagation();
    setRenamingId(conv._id);
    setRenameText(conv.title || "");
  };

  const submitRename = async (id) => {
    const clean = renameText.trim();
    setRenamingId(null);
    if (!clean) return;
    try {
      const res = await renameTutorConversation(id, clean);
      setConversations((prev) => prev.map((c) => (c._id === id ? { ...c, title: res.conversation.title } : c)));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not rename conversation.");
    }
  };

  const handleSend = async (overrideText) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;

    setError("");
    setSending(true);
    setStreamingText("");
    if (!overrideText) setInput("");

    let targetId = activeId;
    try {
      if (!targetId) {
        const createdRes = await createTutorConversation({ courseId: courseId || null });
        const created = createdRes.conversation;
        targetId = created._id;
        setConversations((prev) => [created, ...prev]);
        setActiveId(targetId);
      }

      const optimisticUser = {
        _id: `temp-${Date.now()}`,
        role: "user",
        content: text,
        mode,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUser]);

      const controller = new AbortController();
      abortRef.current = controller;

      let accumulated = "";
      const done = await streamTutorMessage(
        targetId,
        { message: text, mode, courseId: courseId || null, useCourseDocs: Boolean(courseId && useCourseDocs) },
        {
          signal: controller.signal,
          onDelta: (delta) => {
            accumulated += delta;
            setStreamingText(accumulated);
          },
        }
      );

      setStreamingText("");
      if (done?.reply) {
        setMessages((prev) => [...prev, done.reply]);
      } else if (accumulated) {
        setMessages((prev) => [
          ...prev,
          { _id: `ai-${Date.now()}`, role: "assistant", content: accumulated, mode },
        ]);
      }

      if (done?.title) {
        setConversations((prev) =>
          prev.map((c) => (c._id === targetId ? { ...c, title: done.title, lastMessageAt: new Date().toISOString() } : c))
        );
      }
      getAiStatus().then((s) => s?.usage && setUsage(s.usage)).catch(() => {});
    } catch (err) {
      setStreamingText("");
      if (err?.name !== "AbortError") {
        setError(err?.message || "Could not get AI response.");
      }
    } finally {
      setSending(false);
      abortRef.current = null;
    }
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div>
      <PageHeader
        title="AI Personal Tutor"
        subtitle="Ask concepts, follow-ups, examples, or Hinglish explanations tailored to your courses."
        actions={
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <AiUsageBadge usage={usage} />
            <Btn variant="ghost" onClick={() => setSidebarOpen((o) => !o)} className="tutor-mobile-btn">
              {sidebarOpen ? "Hide History" : "History"}
            </Btn>
            <Btn onClick={handleNewConversation} disabled={sending}>+ New Chat</Btn>
          </div>
        }
      />

      <style>{`
        .tutor-shell { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 1rem; height: calc(100vh - 210px); min-height: 520px; }
        .tutor-mobile-btn { display: none !important; }
        @media (max-width: 900px) {
          .tutor-shell { grid-template-columns: 1fr; height: auto; min-height: 560px; }
          .tutor-mobile-btn { display: inline-flex !important; }
          .tutor-sidebar { display: ${sidebarOpen ? "flex" : "none"} !important; max-height: 280px; }
        }
      `}</style>

      <div className="tutor-shell">
        {/* Sidebar */}
        <aside
          className="tutor-sidebar"
          style={{
            background: T.card,
            border: `1px solid ${T.border}`,
            borderRadius: 16,
            padding: "0.9rem",
            display: "flex",
            flexDirection: "column",
            gap: 8,
            overflowY: "auto",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <div style={{ fontSize: "0.72rem", fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: "0.08em", padding: "0.2rem 0.4rem" }}>
            Conversations
          </div>

          {loadingList ? (
            <div style={{ color: T.muted, fontSize: "0.85rem", padding: "0.75rem" }}>Loading…</div>
          ) : conversations.length === 0 ? (
            <div style={{ color: T.muted, fontSize: "0.85rem", padding: "0.75rem" }}>No conversations yet. Start one!</div>
          ) : (
            conversations.map((c) => {
              const active = c._id === activeId;
              return (
                <div
                  key={c._id}
                  onClick={() => { setActiveId(c._id); setSidebarOpen(false); }}
                  style={{
                    padding: "0.65rem 0.75rem",
                    borderRadius: 10,
                    cursor: "pointer",
                    background: active ? "var(--primary-soft)" : "transparent",
                    border: `1px solid ${active ? "rgba(15, 118, 110,0.28)" : "transparent"}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 6,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    {renamingId === c._id ? (
                      <input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={() => submitRename(c._id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") submitRename(c._id);
                          if (e.key === "Escape") setRenamingId(null);
                        }}
                        style={{ width: "100%", padding: "0.2rem 0.4rem", borderRadius: 6, border: `1px solid var(--primary)`, fontSize: "0.82rem" }}
                      />
                    ) : (
                      <>
                        <div style={{ fontSize: "0.85rem", fontWeight: active ? 700 : 500, color: active ? "var(--primary)" : T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {c.title}
                        </div>
                        {c.courseId?.title && (
                          <div style={{ fontSize: "0.72rem", color: T.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            📚 {c.courseId.title}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                    <button
                      type="button"
                      title="Rename"
                      aria-label="Rename conversation"
                      onClick={(e) => startRename(c, e)}
                      style={{ background: "none", border: "none", color: T.muted, cursor: "pointer", fontSize: "0.78rem", padding: 3 }}
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      aria-label="Delete conversation"
                      onClick={(e) => handleDeleteConversation(c._id, e)}
                      style={{ background: "none", border: "none", color: T.red, cursor: "pointer", fontSize: "0.82rem", padding: 3 }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </aside>

        {/* Main Chat Area */}
        <section
          style={{
            background: T.card,
            border: `1px solid ${T.border}`,
            borderRadius: 16,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            boxShadow: "var(--shadow-sm)",
            minHeight: 500,
          }}
        >
          {/* Top Controls */}
          <div style={{ padding: "0.85rem 1.1rem", borderBottom: `1px solid ${T.border}`, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", background: "var(--bg)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <label style={{ fontSize: "0.78rem", fontWeight: 600, color: T.muted }}>Course:</label>
              <select
                className="adm-input"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                disabled={sending}
                style={{ padding: "0.38rem 0.7rem", borderRadius: 8, border: `1px solid ${T.border}`, background: T.card, color: T.text, fontSize: "0.82rem", fontFamily: "inherit" }}
              >
                <option value="">General Learning</option>
                {courses.map((c) => {
                  const cid = c.courseId || c._id || c.id;
                  return <option key={cid} value={cid}>{c.title}</option>;
                })}
              </select>
              {courseId && (
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.78rem", color: T.muted, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={useCourseDocs}
                    onChange={(e) => setUseCourseDocs(e.target.checked)}
                    disabled={sending}
                  />
                  Use course docs ({indexedDocs.length} ready)
                </label>
              )}
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  disabled={sending}
                  style={{
                    padding: "0.3rem 0.7rem",
                    borderRadius: 999,
                    border: `1px solid ${mode === m.id ? "var(--primary)" : T.border}`,
                    background: mode === m.id ? "var(--primary-soft)" : T.card,
                    color: mode === m.id ? "var(--primary)" : T.muted,
                    fontSize: "0.76rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "1.2rem", display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {loadingChat ? (
              <div style={{ color: T.muted, textAlign: "center", padding: "2rem" }}>Loading conversation…</div>
            ) : messages.length === 0 && !streamingText ? (
              <div style={{ margin: "auto", maxWidth: 540, textAlign: "center", padding: "1.5rem 0.5rem" }}>
                <div className="ev-ai-art">
                  <KnowledgeScene
                    variant="assistant"
                    aspect={1}
                    fallback={
                      <div className="ev-crop ev-ai-crop">
                        <img src="/assets/eduverse/eduverse-ai-assistant.png" alt="" width={375} height={435} loading="lazy" decoding="async" draggable="false" />
                      </div>
                    }
                  />
                </div>
                <h2 style={{ fontSize: "1.15rem", fontWeight: 700, marginBottom: 6 }}>How can I help you learn today?</h2>
                <p style={{ color: T.muted, fontSize: "0.88rem", marginBottom: "1.2rem" }}>
                  Ask any topic in English or Hinglish, request simple analogies, or step-by-step examples.
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 8 }}>
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleSend(s)}
                      style={{
                        textAlign: "left",
                        padding: "0.7rem 0.85rem",
                        borderRadius: 10,
                        border: `1px solid ${T.border}`,
                        background: "var(--bg)",
                        color: T.text,
                        fontSize: "0.82rem",
                        cursor: "pointer",
                        fontFamily: "inherit",
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === "user";
                return (
                  <div
                    key={m._id}
                    style={{
                      alignSelf: isUser ? "flex-end" : "flex-start",
                      maxWidth: "82%",
                      padding: "0.85rem 1rem",
                      borderRadius: 14,
                      background: isUser ? "var(--primary)" : "var(--bg)",
                      color: isUser ? "#FFFFFF" : T.text,
                      border: isUser ? "none" : `1px solid ${T.border}`,
                      fontSize: "0.9rem",
                      lineHeight: 1.65,
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                    }}
                  >
                    <div>{m.content}</div>
                    {!isUser && m.sources?.length > 0 && (
                      <AiSourceReferences sources={m.sources} />
                    )}
                    {!isUser && (
                      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>
                        <button
                          type="button"
                          onClick={() => handleCopy(m._id, m.content)}
                          style={{ background: "none", border: "none", color: T.muted, fontSize: "0.72rem", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}
                        >
                          {copiedId === m._id ? "✓ Copied" : "Copy"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {streamingText && (
              <div
                style={{
                  alignSelf: "flex-start",
                  maxWidth: "82%",
                  padding: "0.85rem 1rem",
                  borderRadius: 14,
                  background: "var(--bg)",
                  color: T.text,
                  border: `1px solid var(--primary)`,
                  fontSize: "0.9rem",
                  lineHeight: 1.65,
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                }}
              >
                {streamingText}
                <span style={{ display: "inline-block", width: 8, height: 14, marginLeft: 4, background: "var(--primary)", animation: "pulse 1s infinite" }} />
              </div>
            )}

            {sending && !streamingText && (
              <div style={{ alignSelf: "flex-start", color: T.muted, fontSize: "0.84rem", padding: "0.4rem 0.6rem" }}>
                EduVerse AI is thinking…
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {error && (
            <div style={{ padding: "0 1.1rem 0.75rem" }}>
              <AiErrorState message={error} />
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => { e.preventDefault(); handleSend(); }}
            style={{ padding: "0.85rem 1.1rem", borderTop: `1px solid ${T.border}`, display: "flex", gap: 8, alignItems: "flex-end", background: "var(--bg)" }}
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask a question… (Shift+Enter for new line)"
              disabled={sending}
              style={{
                flex: 1,
                resize: "none",
                borderRadius: 10,
                border: `1px solid ${T.border}`,
                background: T.card,
                color: T.text,
                padding: "0.65rem 0.85rem",
                fontFamily: "inherit",
                fontSize: "0.9rem",
                outline: "none",
              }}
            />
            {sending ? (
              <Btn variant="danger" type="button" onClick={() => abortRef.current?.abort()}>
                Stop
              </Btn>
            ) : (
              <Btn type="submit" disabled={!input.trim()}>
                Send →
              </Btn>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}

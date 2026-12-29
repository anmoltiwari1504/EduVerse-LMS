import { useCallback, useEffect, useState } from "react";
import { T, Badge, Btn, Card, PageHeader } from "./ui";
import {
  createLectureNote,
  deleteNote,
  getCourseNotes,
  getMyCourseDetail,
  getMyCourses,
  updateNote,
} from "../../services/studentService";
import {
  evaluateAiPracticeQuiz,
  generateAiQuiz,
  generateAiSummary,
} from "../../services/aiService";
import { AiErrorState, AiLoadingState, AiResponseCard } from "../../components/ai/AiComponents";

const SUMMARY_TYPES = [
  { id: "short", label: "Short Summary" },
  { id: "detailed", label: "Detailed Summary" },
  { id: "key_points", label: "Key Points" },
  { id: "definitions", label: "Important Definitions" },
  { id: "concept_explanations", label: "Concept Explanations" },
  { id: "revision_notes", label: "Revision Notes" },
  { id: "takeaways", label: "Takeaways" },
];

export default function AiStudyTools() {
  const [tab, setTab] = useState("summary");
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [lectures, setLectures] = useState([]);
  const [lectureId, setLectureId] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // Summary state
  const [summaryType, setSummaryType] = useState("short");
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryResult, setSummaryResult] = useState(null);
  const [savingNote, setSavingNote] = useState(false);

  // Saved notes state (reuses existing LectureNote APIs)
  const [notes, setNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteText, setEditingNoteText] = useState("");

  // Quiz state
  const [questionType, setQuestionType] = useState("mcq");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(5);
  const [quizLoading, setQuizLoading] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [evalLoading, setEvalLoading] = useState(false);
  const [quizResult, setQuizResult] = useState(null);

  useEffect(() => {
    getMyCourses()
      .then((res) => {
        const list = res.courses || [];
        setCourses(list);
        if (list.length > 0) setCourseId(list[0].courseId || list[0]._id || list[0].id || "");
      })
      .catch(() => {});
  }, []);

  const loadLectures = useCallback(async (cid) => {
    if (!cid) {
      setLectures([]);
      setLectureId("");
      return;
    }
    try {
      const res = await getMyCourseDetail(cid);
      setLectures(res.lectures || []);
    } catch {
      setLectures([]);
    }
    setLectureId("");
  }, []);

  const loadNotes = useCallback(async (cid) => {
    if (!cid) {
      setNotes([]);
      return;
    }
    setNotesLoading(true);
    try {
      const res = await getCourseNotes(cid);
      setNotes(res.notes || []);
    } catch {
      setNotes([]);
    } finally {
      setNotesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLectures(courseId);
    loadNotes(courseId);
  }, [courseId, loadLectures, loadNotes]);

  const handleGenerateSummary = async () => {
    if (!courseId) return setError("Please select an enrolled course first.");
    setError("");
    setInfo("");
    setSummaryLoading(true);
    setSummaryResult(null);
    try {
      const res = await generateAiSummary({
        courseId,
        lectureId: lectureId || null,
        summaryType,
      });
      setSummaryResult(res);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not generate summary.");
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleSaveSummaryToNotes = async () => {
    if (!summaryResult?.summary) return;
    if (!lectureId) {
      return setError("Select a specific lecture in the dropdown above to save this summary as a lecture note.");
    }
    setError("");
    setInfo("");
    setSavingNote(true);
    try {
      await createLectureNote(courseId, lectureId, summaryResult.summary.slice(0, 4950));
      setInfo("Saved to your lecture notes.");
      loadNotes(courseId);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not save note.");
    } finally {
      setSavingNote(false);
    }
  };

  const handleUpdateNote = async (id) => {
    const text = editingNoteText.trim();
    if (!text) return;
    setError("");
    try {
      await updateNote(id, text);
      setEditingNoteId(null);
      setEditingNoteText("");
      loadNotes(courseId);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not update note.");
    }
  };

  const handleDeleteNote = async (id) => {
    setError("");
    try {
      await deleteNote(id);
      setNotes((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not delete note.");
    }
  };

  const handleGenerateQuiz = async () => {
    if (!courseId) return setError("Please select an enrolled course first.");
    setError("");
    setInfo("");
    setQuizLoading(true);
    setQuestions([]);
    setAnswers({});
    setQuizResult(null);
    try {
      const res = await generateAiQuiz({
        courseId,
        lectureId: lectureId || null,
        questionType,
        difficulty,
        count: Number(count),
      });
      setQuestions(res.questions || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not generate practice quiz.");
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!questions.length) return;
    setError("");
    setEvalLoading(true);
    try {
      const payload = questions.map((q) => ({
        questionId: q._id,
        answer: answers[q._id] || "",
      }));
      const res = await evaluateAiPracticeQuiz(payload);
      setQuizResult(res);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not evaluate quiz.");
    } finally {
      setEvalLoading(false);
    }
  };

  const lectureTitle = (lid) =>
    lectures.find((l) => String(l.id || l._id) === String(lid))?.title || "Lecture";

  return (
    <div>
      <PageHeader
        title="AI Study Tools"
        subtitle="Generate lecture summaries, save revision notes, and practice quizzes from your course materials."
      />

      {/* Shared Course / Lecture Selector & Tabs */}
      <Card style={{ marginBottom: "1rem", display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <label style={{ fontSize: "0.82rem", fontWeight: 600, color: T.muted }}>Course:</label>
          <select
            className="adm-input"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            style={{ padding: "0.45rem 0.85rem", borderRadius: 10, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text, fontSize: "0.86rem", fontFamily: "inherit", minWidth: 200 }}
          >
            {courses.length === 0 && <option value="">No enrolled courses</option>}
            {courses.map((c) => {
              const cid = c.courseId || c._id || c.id;
              return <option key={cid} value={cid}>{c.title}</option>;
            })}
          </select>

          {lectures.length > 0 && (
            <>
              <label style={{ fontSize: "0.82rem", fontWeight: 600, color: T.muted }}>Lecture:</label>
              <select
                className="adm-input"
                value={lectureId}
                onChange={(e) => setLectureId(e.target.value)}
                style={{ padding: "0.45rem 0.85rem", borderRadius: 10, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text, fontSize: "0.86rem", fontFamily: "inherit", minWidth: 180 }}
              >
                <option value="">All course material</option>
                {lectures.map((l) => {
                  const lid = l.id || l._id;
                  return <option key={lid} value={lid}>{l.title}</option>;
                })}
              </select>
            </>
          )}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Btn variant={tab === "summary" ? "primary" : "ghost"} onClick={() => { setTab("summary"); setError(""); setInfo(""); }}>
            Summaries
          </Btn>
          <Btn variant={tab === "notes" ? "primary" : "ghost"} onClick={() => { setTab("notes"); setError(""); setInfo(""); }}>
            Saved Notes ({notes.length})
          </Btn>
          <Btn variant={tab === "quiz" ? "primary" : "ghost"} onClick={() => { setTab("quiz"); setError(""); setInfo(""); }}>
            Practice Quiz
          </Btn>
        </div>
      </Card>

      {error && (
        <div style={{ marginBottom: "1rem" }}>
          <AiErrorState message={error} />
        </div>
      )}

      {info && (
        <div role="status" style={{ marginBottom: "1rem", padding: "0.75rem 1rem", borderRadius: 10, background: "var(--success-soft)", border: "1px solid rgba(16,185,129,0.3)", color: "#047857", fontSize: "0.88rem", fontWeight: 600 }}>
          {info}
        </div>
      )}

      {tab === "summary" && (
        <div style={{ display: "grid", gap: "1rem" }}>
          <Card style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {SUMMARY_TYPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSummaryType(s.id)}
                  style={{
                    padding: "0.38rem 0.8rem",
                    borderRadius: 999,
                    border: `1px solid ${summaryType === s.id ? "var(--primary)" : T.border}`,
                    background: summaryType === s.id ? "var(--primary-soft)" : T.card,
                    color: summaryType === s.id ? "var(--primary)" : T.muted,
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <Btn onClick={handleGenerateSummary} disabled={summaryLoading || !courseId}>
              {summaryLoading ? "Generating…" : "Generate Summary"}
            </Btn>
          </Card>

          {summaryLoading && <AiLoadingState label="Generating summary from course material…" />}
          {summaryResult && (
            <div style={{ display: "grid", gap: 10 }}>
              <AiResponseCard
                title={`${SUMMARY_TYPES.find((s) => s.id === summaryResult.summaryType)?.label || "Summary"} — ${summaryResult.sourceLabel}`}
                content={summaryResult.summary}
                usage={summaryResult.usage}
              />
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <Btn variant="ghost" onClick={handleSaveSummaryToNotes} disabled={savingNote}>
                  {savingNote ? "Saving…" : lectureId ? "Save to Lecture Notes" : "Select a lecture to save as note"}
                </Btn>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "notes" && (
        <div style={{ display: "grid", gap: "0.9rem" }}>
          {notesLoading ? (
            <AiLoadingState label="Loading saved notes…" />
          ) : notes.length === 0 ? (
            <Card>
              <div style={{ color: T.muted, fontSize: "0.9rem", textAlign: "center", padding: "1.5rem 0" }}>
                No saved notes for this course yet. Generate a summary for a lecture and click &ldquo;Save to Lecture Notes&rdquo;.
              </div>
            </Card>
          ) : (
            notes.map((n) => (
              <Card key={n._id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                  <Badge kind="student">{lectureTitle(n.lectureId)}</Badge>
                  <div style={{ display: "flex", gap: 8 }}>
                    {editingNoteId === n._id ? (
                      <>
                        <Btn small onClick={() => handleUpdateNote(n._id)}>Save</Btn>
                        <Btn small variant="ghost" onClick={() => { setEditingNoteId(null); setEditingNoteText(""); }}>Cancel</Btn>
                      </>
                    ) : (
                      <>
                        <Btn small variant="ghost" onClick={() => { setEditingNoteId(n._id); setEditingNoteText(n.content); }}>Edit</Btn>
                        <Btn small variant="danger" onClick={() => handleDeleteNote(n._id)}>Delete</Btn>
                      </>
                    )}
                  </div>
                </div>
                {editingNoteId === n._id ? (
                  <textarea
                    rows={5}
                    value={editingNoteText}
                    onChange={(e) => setEditingNoteText(e.target.value)}
                    style={{ width: "100%", padding: "0.7rem", borderRadius: 10, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text, fontFamily: "inherit", fontSize: "0.9rem", resize: "vertical" }}
                  />
                ) : (
                  <div style={{ color: T.text, fontSize: "0.9rem", lineHeight: 1.65, whiteSpace: "pre-wrap" }}>
                    {n.content}
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "quiz" && (
        <div style={{ display: "grid", gap: "1rem" }}>
          <Card style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", color: T.muted, fontWeight: 600 }}>
              Question Type
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value)}
                style={{ padding: "0.45rem 0.8rem", borderRadius: 10, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text, fontFamily: "inherit" }}
              >
                <option value="mcq">Multiple Choice (MCQ)</option>
                <option value="true_false">True / False</option>
                <option value="short_answer">Short Answer</option>
              </select>
            </label>

            <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", color: T.muted, fontWeight: 600 }}>
              Difficulty
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                style={{ padding: "0.45rem 0.8rem", borderRadius: 10, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text, fontFamily: "inherit" }}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>

            <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", color: T.muted, fontWeight: 600 }}>
              Questions
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                style={{ padding: "0.45rem 0.8rem", borderRadius: 10, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text, fontFamily: "inherit" }}
              >
                {[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>

            <Btn onClick={handleGenerateQuiz} disabled={quizLoading || !courseId}>
              {quizLoading ? "Generating…" : "Generate Practice Quiz"}
            </Btn>
          </Card>

          {quizLoading && <AiLoadingState label="Creating practice questions from your course…" />}

          {questions.length > 0 && !quizResult && (
            <div style={{ display: "grid", gap: "0.9rem" }}>
              {questions.map((q, idx) => (
                <Card key={q._id}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>Q{idx + 1}. {q.prompt}</span>
                    <Badge kind="student">{q.difficulty}</Badge>
                  </div>
                  {q.type === "short_answer" ? (
                    <input
                      value={answers[q._id] || ""}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q._id]: e.target.value }))}
                      placeholder="Type your short answer…"
                      style={{ width: "100%", padding: "0.6rem 0.85rem", borderRadius: 10, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text, fontFamily: "inherit" }}
                    />
                  ) : (
                    <div style={{ display: "grid", gap: 6 }}>
                      {(q.options || []).map((opt) => {
                        const checked = answers[q._id] === opt;
                        return (
                          <label
                            key={opt}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                              padding: "0.55rem 0.8rem",
                              borderRadius: 10,
                              border: `1px solid ${checked ? "var(--primary)" : T.border}`,
                              background: checked ? "var(--primary-soft)" : "var(--bg)",
                              cursor: "pointer",
                              fontSize: "0.88rem",
                            }}
                          >
                            <input
                              type="radio"
                              name={q._id}
                              checked={checked}
                              onChange={() => setAnswers((prev) => ({ ...prev, [q._id]: opt }))}
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </Card>
              ))}
              <div>
                <Btn onClick={handleSubmitQuiz} disabled={evalLoading}>
                  {evalLoading ? "Checking…" : "Submit Practice Quiz"}
                </Btn>
              </div>
            </div>
          )}

          {quizResult && (
            <Card style={{ display: "grid", gap: "1rem" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                <div>
                  <h3 style={{ fontSize: "1.2rem", fontWeight: 800 }}>
                    Score: {quizResult.correctCount} / {quizResult.total} ({quizResult.scorePercent}%)
                  </h3>
                  <p style={{ color: T.muted, fontSize: "0.85rem", marginTop: 2 }}>
                    Practice quiz only — does not affect your official exam grades.
                  </p>
                </div>
                <Btn variant="ghost" onClick={handleGenerateQuiz}>Try New Quiz</Btn>
              </div>

              {quizResult.weakTopics?.length > 0 && (
                <div style={{ padding: "0.75rem 1rem", borderRadius: 10, background: "var(--warning-soft)", border: "1px solid rgba(245,158,11,0.3)", fontSize: "0.85rem", color: "#B45309" }}>
                  <strong>Topics to revise:</strong> {quizResult.weakTopics.map((t) => `${t.topic} (${t.misses})`).join(", ")}
                </div>
              )}

              <div style={{ display: "grid", gap: 10 }}>
                {(quizResult.breakdown || []).map((b, i) => (
                  <div
                    key={b.questionId}
                    style={{
                      padding: "0.85rem 1rem",
                      borderRadius: 12,
                      border: `1px solid ${b.isCorrect ? "rgba(16,185,129,0.35)" : "rgba(239,68,68,0.35)"}`,
                      background: b.isCorrect ? "var(--success-soft)" : "var(--danger-soft)",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>
                      {b.isCorrect ? "✓" : "✕"} Q{i + 1}. {b.prompt}
                    </div>
                    <div style={{ fontSize: "0.82rem", marginTop: 4 }}>
                      <strong>Your answer:</strong> {b.givenAnswer || "—"} &nbsp;|&nbsp; <strong>Correct:</strong> {b.correctAnswer}
                    </div>
                    <div style={{ fontSize: "0.82rem", color: T.text, marginTop: 4 }}>
                      {b.explanation}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

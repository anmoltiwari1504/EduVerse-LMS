import { useCallback, useEffect, useState } from "react";
import { C, inputStyle, labelStyle } from "./theme";
import { Badge, Button, Card, Empty, Field, Message } from "./ui";
import { getInstructorCourses } from "../../services/instructorService";
import { listQuestionBanks } from "../../services/examService";
import {
  analyzeAiSubmission,
  approveAiQuestion,
  generateAiInstructorContent,
  getAiCourseInsights,
  listAiGeneratedQuestions,
  rejectAiQuestion,
  updateAiGeneratedQuestion,
} from "../../services/aiService";
import { AiLoadingState, AiResponseCard } from "../../components/ai/AiComponents";

const CONTENT_TASKS = [
  { id: "learning_objectives", label: "Learning Objectives" },
  { id: "improve_description", label: "Improve Description" },
  { id: "resource_suggestions", label: "Resource Suggestions" },
  { id: "lesson_outline", label: "Lesson Outline" },
];

export default function InstructorAiAssistant() {
  const [tab, setTab] = useState("insights");
  const [courses, setCourses] = useState([]);
  const [banks, setBanks] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [bankId, setBankId] = useState("");
  const [msg, setMsg] = useState({ type: "error", text: "" });

  // Insights
  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);

  // Content Assistant
  const [task, setTask] = useState("learning_objectives");
  const [contentInput, setContentInput] = useState("");
  const [contentLoading, setContentLoading] = useState(false);
  const [draftContent, setDraftContent] = useState("");

  // Assignment Feedback
  const [submissionId, setSubmissionId] = useState("");
  const [rubric, setRubric] = useState("");
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackResult, setFeedbackResult] = useState(null);

  // Draft Quiz Review
  const [drafts, setDrafts] = useState([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editPrompt, setEditPrompt] = useState("");
  const [editExplanation, setEditExplanation] = useState("");

  useEffect(() => {
    Promise.allSettled([getInstructorCourses(), listQuestionBanks()]).then(([cRes, bRes]) => {
      if (cRes.status === "fulfilled") {
        const list = cRes.value.courses || [];
        setCourses(list);
        if (list.length) setCourseId(list[0]._id);
      }
      if (bRes.status === "fulfilled") {
        const list = bRes.value.banks || [];
        setBanks(list);
        if (list.length) setBankId(list[0]._id);
      }
    });
  }, []);

  const loadInsights = useCallback(async (cid) => {
    if (!cid) return;
    setInsightsLoading(true);
    setMsg({ type: "error", text: "" });
    try {
      const res = await getAiCourseInsights(cid);
      setInsights(res);
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Could not load course insights." });
    } finally {
      setInsightsLoading(false);
    }
  }, []);

  const loadDrafts = useCallback(async (cid) => {
    if (!cid) return;
    setDraftsLoading(true);
    try {
      const res = await listAiGeneratedQuestions({ courseId: cid });
      setDrafts(res.questions || []);
    } catch {
      setDrafts([]);
    } finally {
      setDraftsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (courseId) {
      loadInsights(courseId);
      loadDrafts(courseId);
    }
  }, [courseId, loadInsights, loadDrafts]);

  const handleGenerateContent = async () => {
    if (!courseId) return;
    setContentLoading(true);
    setDraftContent("");
    setMsg({ type: "error", text: "" });
    try {
      const res = await generateAiInstructorContent({ courseId, task, input: contentInput });
      setDraftContent(res.draftContent || "");
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Could not generate draft content." });
    } finally {
      setContentLoading(false);
    }
  };

  const handleAnalyzeSubmission = async () => {
    if (!submissionId.trim()) {
      return setMsg({ type: "error", text: "Enter a student submission ID to analyze." });
    }
    setFeedbackLoading(true);
    setFeedbackResult(null);
    setMsg({ type: "error", text: "" });
    try {
      const res = await analyzeAiSubmission(submissionId.trim(), rubric);
      setFeedbackResult(res);
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Could not analyze submission." });
    } finally {
      setFeedbackLoading(false);
    }
  };

  const handleSaveDraftEdit = async (id) => {
    setMsg({ type: "error", text: "" });
    try {
      await updateAiGeneratedQuestion(id, { prompt: editPrompt, explanation: editExplanation });
      setEditingId(null);
      setMsg({ type: "info", text: "Draft question updated." });
      loadDrafts(courseId);
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Could not update question." });
    }
  };

  const handleApproveDraft = async (id) => {
    if (!bankId) return setMsg({ type: "error", text: "Select a question bank first." });
    setMsg({ type: "error", text: "" });
    try {
      await approveAiQuestion(id, bankId);
      setMsg({ type: "info", text: "Question approved and saved to your question bank." });
      loadDrafts(courseId);
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Could not approve question." });
    }
  };

  const handleRejectDraft = async (id) => {
    setMsg({ type: "error", text: "" });
    try {
      await rejectAiQuestion(id);
      setMsg({ type: "info", text: "Draft question rejected." });
      loadDrafts(courseId);
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Could not reject question." });
    }
  };

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: "1.7rem", fontWeight: 800, color: C.text }}>AI Instructor Assistant</h1>
          <p style={{ color: C.muted, fontSize: "0.9rem", marginTop: 2 }}>
            Course insights, draft content, grading suggestions, and quiz review. You stay in full control of grades and publishing.
          </p>
        </div>

        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          style={{ ...inputStyle, width: "auto", minWidth: 230 }}
          aria-label="Select course"
        >
          {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
        </select>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button variant={tab === "insights" ? "primary" : "ghost"} onClick={() => setTab("insights")}>Course Insights</Button>
        <Button variant={tab === "feedback" ? "primary" : "ghost"} onClick={() => setTab("feedback")}>Assignment Feedback</Button>
        <Button variant={tab === "content" ? "primary" : "ghost"} onClick={() => setTab("content")}>Content Assistant</Button>
        <Button variant={tab === "drafts" ? "primary" : "ghost"} onClick={() => setTab("drafts")}>Quiz Drafts ({drafts.length})</Button>
      </div>

      <Message type={msg.type} text={msg.text} />

      {tab === "insights" && (
        <div style={{ display: "grid", gap: "1rem" }}>
          {insightsLoading ? (
            <AiLoadingState label="Analyzing course metrics…" />
          ) : insights ? (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "0.9rem" }}>
                {[
                  ["Enrolled Students", insights.metrics?.enrolledCount ?? 0],
                  ["Completed", insights.metrics?.completedCount ?? 0],
                  ["Avg Completion", `${insights.metrics?.avgCompletionPercent ?? 0}%`],
                  ["Exam Attempts", insights.metrics?.examAttemptsCount ?? 0],
                  ["Avg Exam Score", insights.metrics?.avgExamPercent != null ? `${insights.metrics.avgExamPercent}%` : "—"],
                ].map(([label, val]) => (
                  <Card key={label}>
                    <div style={{ fontSize: "0.78rem", color: C.muted }}>{label}</div>
                    <div style={{ fontSize: "1.6rem", fontWeight: 800, color: C.primary, marginTop: 4 }}>{val}</div>
                  </Card>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1rem" }}>
                <Card>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 10 }}>Difficult Topics</h3>
                  {!insights.difficultTopics?.length ? (
                    <Empty>No exam difficulty data yet.</Empty>
                  ) : (
                    insights.difficultTopics.map((t) => (
                      <div key={t.topic} style={{ display: "flex", justifyContent: "space-between", padding: "0.5rem 0", borderTop: `1px solid ${C.border}`, fontSize: "0.88rem" }}>
                        <span>{t.topic}</span>
                        <Badge tone={t.errorRatePercent >= 50 ? "danger" : "draft"}>{t.errorRatePercent}% missed</Badge>
                      </div>
                    ))
                  )}
                </Card>

                <Card>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 10 }}>Frequently Missed Questions</h3>
                  {!insights.missedQuestions?.length ? (
                    <Empty>No missed questions recorded yet.</Empty>
                  ) : (
                    insights.missedQuestions.map((q) => (
                      <div key={q.questionId} style={{ padding: "0.5rem 0", borderTop: `1px solid ${C.border}`, fontSize: "0.84rem" }}>
                        <div style={{ fontWeight: 600 }}>{q.prompt}</div>
                        <div style={{ color: C.muted, fontSize: "0.75rem" }}>{q.wrong}/{q.attempts} missed ({q.errorRatePercent}%)</div>
                      </div>
                    ))
                  )}
                </Card>
              </div>
            </>
          ) : (
            <Card><Empty>Select one of your courses to view insights.</Empty></Card>
          )}
        </div>
      )}

      {tab === "feedback" && (
        <div style={{ display: "grid", gap: "1rem" }}>
          <Card style={{ display: "grid", gap: 12 }}>
            <div style={{ fontSize: "0.85rem", color: C.muted }}>
              AI only generates a <strong>draft grading suggestion</strong>. Official grades are never modified automatically.
            </div>
            <Field label="Student Submission ID">
              <input
                value={submissionId}
                onChange={(e) => setSubmissionId(e.target.value)}
                placeholder="Paste submission ID from Assignments"
                style={inputStyle}
              />
            </Field>
            <Field label="Optional Rubric / Evaluation Criteria">
              <textarea
                rows={3}
                value={rubric}
                onChange={(e) => setRubric(e.target.value)}
                placeholder="e.g., 40% accuracy, 30% clarity, 30% practical examples"
                style={{ ...inputStyle, resize: "vertical" }}
              />
            </Field>
            <div>
              <Button onClick={handleAnalyzeSubmission} disabled={feedbackLoading}>
                {feedbackLoading ? "Analyzing…" : "Generate Feedback Suggestion"}
              </Button>
            </div>
          </Card>

          {feedbackLoading && <AiLoadingState label="Reviewing submission against rubric…" />}

          {feedbackResult && (
            <Card style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>{feedbackResult.assignmentTitle} — Draft Suggestion</h3>
                <Badge tone="free">Suggested: {feedbackResult.suggestion.suggestedMarks} / {feedbackResult.maxScore}</Badge>
              </div>
              <p style={{ fontSize: "0.9rem", color: C.text, lineHeight: 1.6 }}>{feedbackResult.suggestion.feedback}</p>
              <div style={{ fontSize: "0.84rem", color: C.muted }}><strong>Reasoning:</strong> {feedbackResult.suggestion.marksExplanation}</div>
              {feedbackResult.suggestion.strengths?.length > 0 && (
                <div style={{ fontSize: "0.85rem" }}><strong>Strengths:</strong> {feedbackResult.suggestion.strengths.join("; ")}</div>
              )}
              {feedbackResult.suggestion.missingConcepts?.length > 0 && (
                <div style={{ fontSize: "0.85rem" }}><strong>Missing Concepts:</strong> {feedbackResult.suggestion.missingConcepts.join("; ")}</div>
              )}
              {feedbackResult.suggestion.improvements?.length > 0 && (
                <div style={{ fontSize: "0.85rem" }}><strong>Suggested Improvements:</strong> {feedbackResult.suggestion.improvements.join("; ")}</div>
              )}
            </Card>
          )}
        </div>
      )}

      {tab === "content" && (
        <div style={{ display: "grid", gap: "1rem" }}>
          <Card style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {CONTENT_TASKS.map((t) => (
                <Button key={t.id} variant={task === t.id ? "primary" : "ghost"} onClick={() => setTask(t.id)}>
                  {t.label}
                </Button>
              ))}
            </div>
            <Field label="Topic / Existing Description / Notes">
              <textarea
                rows={4}
                value={contentInput}
                onChange={(e) => setContentInput(e.target.value)}
                placeholder="Paste a lesson description or topic details…"
                style={{ ...inputStyle, resize: "vertical" }}
              />
            </Field>
            <div>
              <Button onClick={handleGenerateContent} disabled={contentLoading || !courseId}>
                {contentLoading ? "Generating…" : "Generate Draft"}
              </Button>
            </div>
          </Card>

          {contentLoading && <AiLoadingState label="Drafting curriculum content…" />}
          {draftContent && <AiResponseCard title="Editable Draft" content={draftContent} />}
        </div>
      )}

      {tab === "drafts" && (
        <div style={{ display: "grid", gap: "0.9rem" }}>
          <Card style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <label style={labelStyle}>Target Question Bank for Approval:</label>
            <select
              value={bankId}
              onChange={(e) => setBankId(e.target.value)}
              style={{ ...inputStyle, width: "auto", minWidth: 220 }}
            >
              {banks.length === 0 && <option value="">No question banks</option>}
              {banks.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </Card>

          {draftsLoading ? (
            <AiLoadingState label="Loading draft questions…" />
          ) : drafts.length === 0 ? (
            <Card><Empty>No AI-generated questions for this course yet.</Empty></Card>
          ) : (
            drafts.map((q) => (
              <Card key={q._id} style={{ display: "grid", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Badge tone={q.status === "approved" ? "live" : q.status === "rejected" ? "danger" : "draft"}>{q.status}</Badge>
                    <Badge tone="neutral">{q.type}</Badge>
                    <Badge tone="free">{q.difficulty}</Badge>
                  </div>
                  {q.status === "draft" && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {editingId === q._id ? (
                        <>
                          <Button onClick={() => handleSaveDraftEdit(q._id)}>Save Edit</Button>
                          <Button variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                        </>
                      ) : (
                        <>
                          <Button variant="ghost" onClick={() => { setEditingId(q._id); setEditPrompt(q.prompt); setEditExplanation(q.explanation); }}>Edit</Button>
                          <Button onClick={() => handleApproveDraft(q._id)}>Approve</Button>
                          <Button variant="danger" onClick={() => handleRejectDraft(q._id)}>Reject</Button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {editingId === q._id ? (
                  <div style={{ display: "grid", gap: 8 }}>
                    <textarea rows={2} value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} style={inputStyle} />
                    <textarea rows={2} value={editExplanation} onChange={(e) => setEditExplanation(e.target.value)} style={inputStyle} />
                  </div>
                ) : (
                  <>
                    <div style={{ fontWeight: 700, fontSize: "0.94rem" }}>{q.prompt}</div>
                    {q.options?.length > 0 && (
                      <div style={{ fontSize: "0.82rem", color: C.muted }}>Options: {q.options.join(" | ")}</div>
                    )}
                    <div style={{ fontSize: "0.82rem" }}><strong>Correct:</strong> {q.correctAnswer}</div>
                    <div style={{ fontSize: "0.82rem", color: C.muted }}>{q.explanation}</div>
                  </>
                )}
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}

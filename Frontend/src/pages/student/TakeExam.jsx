import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Card, Button, Message, Badge, Empty } from "../instructor/ui";
import { C, errorText, fmtDateTime, fmtClock } from "../instructor/theme";
import { getStudentAttempt, saveStudentAnswers, submitStudentAttempt } from "../../services/examService";

const AUTOSAVE_DELAY = 600;   // ms after the last change
const AUTOSAVE_EVERY = 20000; // ms, while there are unsaved changes

// The server's clock decides the time left, so a wrong device clock cannot extend the attempt.
const useCountdown = (deadlineIso, offsetMs, onZero) => {
  const [left, setLeft] = useState(null);
  const zeroRef = useRef(onZero);
  useEffect(() => { zeroRef.current = onZero; });
  useEffect(() => {
    if (!deadlineIso) return undefined;
    const deadline = new Date(deadlineIso).getTime();
    let fired = false;
    const tick = () => {
      const secs = Math.max(0, Math.floor((deadline - (Date.now() + offsetMs)) / 1000));
      setLeft(secs);
      if (secs === 0 && !fired) { fired = true; zeroRef.current?.(); }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadlineIso, offsetMs]);
  return left;
};

// Result of a finished attempt: score (if the instructor shows it), pass status, and the review (if allowed).
export function StudentResult({ result, message }) {
  const a = result.attempt;
  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <Link to="/student/exams" style={{ color: C.muted, fontSize: "0.85rem", textDecoration: "none" }}>← Examinations</Link>
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>{a.examTitle}</h1>
        <p style={{ color: C.muted, fontSize: "0.9rem" }}>Attempt {a.attemptNumber} · {a.status === "expired" ? "time ran out, saved answers were submitted" : "submitted"} {fmtDateTime(a.submittedAt)}</p>
      </div>
      {message && <Message type="success" text={message} />}
      <Card>
        {a.scoreVisible ? (
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ fontSize: "1.8rem", fontWeight: 800 }}>{a.score} <span style={{ color: C.muted, fontSize: "1rem", fontWeight: 500 }}>/ {a.totalMarks}</span></div>
            <div>{a.percentage}%</div>
            <Badge tone={a.passed ? "live" : "danger"}>{a.passed ? "Passed" : "Not passed"}</Badge>
            <div style={{ color: C.muted, fontSize: "0.88rem" }}>{a.correctCount} correct · {a.wrongCount} wrong · {a.unansweredCount} unanswered · time {fmtClock(a.timeTakenSeconds)}</div>
          </div>
        ) : (
          <p style={{ color: C.muted }}>Your instructor has hidden scores for this examination. Time taken: {fmtClock(a.timeTakenSeconds)}.</p>
        )}
      </Card>
      {result.review === null ? (
        <Card><p style={{ color: C.muted, fontSize: "0.9rem" }}>Correct answers are not shown for this examination.</p></Card>
      ) : result.review.map((q, i) => (
        <Card key={String(q.id)}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <strong style={{ overflowWrap: "anywhere" }}>{i + 1}. {q.prompt}</strong>
            {q.outcome && <Badge tone={q.outcome === "correct" ? "live" : q.outcome === "wrong" ? "danger" : "neutral"}>{q.outcome === "correct" ? "Correct" : q.outcome === "wrong" ? "Wrong" : "Unanswered"}{q.awarded ? ` · ${q.awarded > 0 ? "+" : ""}${q.awarded}` : ""}</Badge>}
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            {q.options.map((o) => (
              <div key={String(o.id)} style={{ padding: "0.5rem 0.7rem", borderRadius: 8, fontSize: "0.9rem", border: `1px solid ${o.isCorrect ? "#34d399" : o.selected ? "#f87171" : C.border}`, background: o.isCorrect ? "rgba(52,211,153,0.08)" : "transparent" }}>
                {o.isCorrect ? "✓ " : ""}{o.selected ? "● " : "○ "}{o.text}
              </div>
            ))}
          </div>
          {q.explanation && <p style={{ color: C.muted, fontSize: "0.88rem", marginTop: 8, lineHeight: 1.6 }}>{q.explanation}</p>}
        </Card>
      ))}
    </div>
  );
}

// The exam itself: one question at a time, autosave, countdown, mark for review, and a confirmed submit.
export default function TakeExam() {
  const { attemptId } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [state, setState] = useState(null); // in-progress view: { attempt, questions, answers }
  const [result, setResult] = useState(null); // finished view: { attempt, review }
  const [answers, setAnswers] = useState({}); // questionId -> { optionIds, markedForReview }
  const [index, setIndex] = useState(0);
  const [offsetMs, setOffsetMs] = useState(0);
  const [saveState, setSaveState] = useState({ status: "idle", at: null });
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const latest = useRef(answers);
  useEffect(() => { latest.current = answers; }, [answers]);

  const applyView = useCallback((view) => {
    if (view.attempt.status === "in_progress") {
      setState(view);
      setResult(null);
      const map = {};
      for (const a of view.answers) map[String(a.questionId)] = { optionIds: a.optionIds.map(String), markedForReview: !!a.markedForReview };
      setAnswers(map);
      setOffsetMs(new Date(view.attempt.serverNow).getTime() - Date.now());
      setDirty(false);
    } else {
      setState(null);
      setResult(view);
    }
  }, []);

  const reload = useCallback(() => getStudentAttempt(attemptId).then(applyView).catch((err) => setError(errorText(err, "Could not load the attempt"))), [attemptId, applyView]);

  useEffect(() => {
    let alive = true;
    getStudentAttempt(attemptId)
      .then((v) => { if (alive) applyView(v); })
      .catch((err) => alive && setError(errorText(err, "Could not load the attempt")))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [attemptId, applyView]);

  // save the whole set of answers; the server checks every option and the deadline
  const persist = useCallback(async () => {
    if (!state) return;
    const list = state.questions.map((q) => {
      const a = latest.current[String(q.id)] || { optionIds: [], markedForReview: false };
      return { questionId: q.id, optionIds: a.optionIds, markedForReview: a.markedForReview };
    });
    setSaveState((s) => ({ ...s, status: "saving" }));
    try {
      const r = await saveStudentAnswers(attemptId, list);
      setDirty(false);
      setSaveState({ status: "saved", at: r.savedAt });
    } catch (err) {
      if (err?.response?.status === 409) { await reload(); return; }
      setSaveState((s) => ({ ...s, status: "error" }));
    }
  }, [attemptId, state, reload]);

  // autosave shortly after a change, and at least every AUTOSAVE_EVERY ms while there are changes
  useEffect(() => {
    if (!dirty) return undefined;
    const t = setTimeout(persist, AUTOSAVE_DELAY);
    return () => clearTimeout(t);
  }, [dirty, answers, persist]);
  useEffect(() => {
    if (!dirty) return undefined;
    const t = setInterval(persist, AUTOSAVE_EVERY);
    return () => clearInterval(t);
  }, [dirty, persist]);

  const doSubmit = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    setConfirming(false);
    try {
      // flush unsaved answers first; the server still refuses them if the deadline has passed
      await persist();
      const r = await submitStudentAttempt(attemptId);
      setSubmitMessage(r.message || "Examination submitted");
      setState(null);
      setResult({ attempt: r.attempt, review: r.review });
    } catch (err) {
      if (err?.response?.status === 409) {
        setSubmitMessage("This attempt was already submitted.");
        await reload();
      } else {
        setError(errorText(err, "Submit failed. Your answers are saved; try again."));
      }
    } finally {
      setSubmitting(false);
    }
  }, [attemptId, persist, reload, submitting]);

  const left = useCountdown(state?.attempt.deadlineAt, offsetMs, () => doSubmit());

  // warn before leaving a running attempt
  useEffect(() => {
    if (!state) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state]);

  const setAnswer = (qid, patch) => {
    setAnswers((prev) => {
      const cur = prev[String(qid)] || { optionIds: [], markedForReview: false };
      return { ...prev, [String(qid)]: { ...cur, ...patch } };
    });
    setDirty(true);
  };

  const toggleOption = (q, optId) => {
    const cur = (answers[String(q.id)] || { optionIds: [] }).optionIds;
    let next;
    if (q.type === "single") next = [optId];
    else next = cur.includes(optId) ? cur.filter((x) => x !== optId) : [...cur, optId];
    setAnswer(q.id, { optionIds: next });
  };

  const counts = useMemo(() => {
    if (!state) return { answered: 0, marked: 0, unanswered: 0 };
    let answered = 0, marked = 0;
    for (const q of state.questions) {
      const a = answers[String(q.id)];
      if (a?.optionIds?.length) answered += 1;
      if (a?.markedForReview) marked += 1;
    }
    return { answered, marked, unanswered: state.questions.length - answered };
  }, [state, answers]);

  if (loading) return <p style={{ color: C.muted }}>Loading attempt…</p>;
  if (error && !state && !result) return <Message type="error" text={error} />;
  if (result) return <StudentResult result={result} message={submitMessage} />;
  if (!state) return <Empty>This attempt is not available.</Empty>;

  const q = state.questions[index];
  const a = answers[String(q.id)] || { optionIds: [], markedForReview: false };
  const lowTime = left !== null && left <= 60;
  const cellStyle = (i, qid) => {
    const ans = answers[String(qid)];
    const answered = ans?.optionIds?.length > 0;
    const isCurrent = i === index;
    let background = "rgba(255,255,255,0.04)";
    if (answered) background = "rgba(52,211,153,0.18)";
    if (ans?.markedForReview) background = "rgba(251,191,36,0.2)";
    return {
      width: 40, height: 40, borderRadius: 10, cursor: "pointer", color: C.text, fontWeight: 600,
      border: `1px solid ${isCurrent ? C.primary : C.border}`, background,
    };
  };

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: "1.3rem", fontWeight: 800, overflowWrap: "anywhere" }}>{state.attempt.examTitle}</h1>
          <div style={{ color: C.muted, fontSize: "0.82rem" }}>Attempt {state.attempt.attemptNumber} · {state.attempt.totalMarks} marks</div>
        </div>
        <div role="timer" aria-live="off" style={{ fontSize: "1.25rem", fontWeight: 800, padding: "0.5rem 0.9rem", borderRadius: 12, border: `1px solid ${lowTime ? "#f87171" : C.border}`, color: lowTime ? "#fca5a5" : C.text }}>
          {left === null ? "--:--" : fmtClock(left)}
        </div>
      </div>
      <Message type="error" text={error} />
      <div style={{ fontSize: "0.82rem", color: saveState.status === "error" ? "#fca5a5" : C.muted }}>
        {saveState.status === "saving" && "Saving…"}
        {saveState.status === "saved" && !dirty && `Saved at ${new Date(saveState.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`}
        {saveState.status === "error" && "Could not save. Your answers will be retried."}
        {dirty && saveState.status !== "saving" && "Unsaved changes"}
      </div>

      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "minmax(0, 1fr) 220px", alignItems: "start" }} className="exam-grid">
        <Card>
          <div style={{ color: C.muted, fontSize: "0.82rem", marginBottom: 8 }}>
            Question {index + 1} of {state.questions.length} · {q.marks} mark{q.marks === 1 ? "" : "s"} · {q.type === "multiple" ? "choose all that apply" : "choose one"}
          </div>
          <div style={{ fontWeight: 600, fontSize: "1.05rem", lineHeight: 1.5, overflowWrap: "anywhere" }}>{q.prompt}</div>
          {q.description && <p style={{ color: C.muted, marginTop: 8, whiteSpace: "pre-wrap" }}>{q.description}</p>}
          <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
            {q.options.map((o) => {
              const checked = a.optionIds.includes(String(o.id));
              return (
                <label key={String(o.id)} style={{ display: "flex", gap: 10, alignItems: "center", padding: "0.7rem 0.9rem", borderRadius: 10, cursor: "pointer", border: `1px solid ${checked ? C.primary : C.border}`, background: checked ? "rgba(129,140,248,0.12)" : "transparent" }}>
                  <input type={q.type === "single" ? "radio" : "checkbox"} name={`q-${q.id}`} checked={checked} onChange={() => toggleOption(q, String(o.id))} />
                  <span>{o.text}</span>
                </label>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16, justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Button variant="ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>← Previous</Button>
              <Button variant="ghost" disabled={index === state.questions.length - 1} onClick={() => setIndex(index + 1)}>Next →</Button>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Button variant="ghost" onClick={() => setAnswer(q.id, { markedForReview: !a.markedForReview })}>{a.markedForReview ? "Unmark review" : "Mark for review"}</Button>
              <Button variant="ghost" disabled={a.optionIds.length === 0} onClick={() => setAnswer(q.id, { optionIds: [] })}>Clear answer</Button>
            </div>
          </div>
        </Card>

        <Card style={{ display: "grid", gap: 10 }}>
          <div style={{ fontSize: "0.85rem", color: C.muted }}>{counts.answered} answered · {counts.unanswered} unanswered · {counts.marked} marked</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 40px)", gap: 6 }}>
            {state.questions.map((qq, i) => (
              <button key={String(qq.id)} type="button" style={cellStyle(i, qq.id)} onClick={() => setIndex(i)} aria-label={`Question ${i + 1}`}>{i + 1}</button>
            ))}
          </div>
          <div style={{ fontSize: "0.78rem", color: C.muted, display: "grid", gap: 4 }}>
            <span>Green: answered · Amber: marked for review</span>
          </div>
          {!confirming ? (
            <Button onClick={() => setConfirming(true)} disabled={submitting}>Submit examination</Button>
          ) : (
            <div style={{ display: "grid", gap: 8, borderTop: `1px solid ${C.border}`, paddingTop: 10 }}>
              <div style={{ fontSize: "0.88rem" }}>Submit now? You have {counts.unanswered} unanswered question{counts.unanswered === 1 ? "" : "s"}. You cannot change answers after submitting.</div>
              <Button onClick={() => doSubmit()} disabled={submitting}>{submitting ? "Submitting…" : "Yes, submit"}</Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>Keep working</Button>
            </div>
          )}
        </Card>
      </div>
      <style>{`@media (max-width: 760px) { .exam-grid { grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}

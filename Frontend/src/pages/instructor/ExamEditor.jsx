import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Card, Button, Field, Message } from "./ui";
import { C, inputStyle, errorText } from "./theme";
import { listInstructorCourses } from "../../services/instructorService";
import { listQuestionBanks, listBankQuestions, getExam, createExam, updateExam } from "../../services/examService";

// datetime-local value <-> ISO string (the browser's local time)
const toLocal = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const DEFAULTS = {
  courseId: "", sectionName: "", title: "", instructions: "", durationMinutes: 30, totalMarks: 10, passingMarks: 5, maxAttempts: 1,
  startsAt: "", endsAt: "", negativeEnabled: false, negativePenalty: 0.25, randomizeQuestions: false, randomizeOptions: false,
  mode: "fixed", questionIds: [], bankIds: [], count: 5, difficulty: "any", topic: "",
  showScore: true, showCorrectAnswers: "after_submit", showExplanations: false,
};

// client-side checks mirror the server; the server decides
const validate = (f) => {
  const e = {};
  if (!f.courseId) e.courseId = "Choose a course";
  if (!f.title.trim()) e.title = "Give the examination a title";
  if (!(f.durationMinutes >= 1)) e.durationMinutes = "Duration must be at least 1 minute";
  if (!(f.totalMarks >= 1)) e.totalMarks = "Total marks must be at least 1";
  if (Number(f.passingMarks) > Number(f.totalMarks)) e.passingMarks = "Passing marks cannot be more than total marks";
  if (!f.startsAt || !f.endsAt) e.endsAt = "Set the start and end dates";
  else if (new Date(f.endsAt) <= new Date(f.startsAt)) e.endsAt = "The end date must be after the start date";
  if (f.negativeEnabled && !(f.negativePenalty > 0)) e.negativePenalty = "Set a penalty above 0";
  if (f.showExplanations && f.showCorrectAnswers === "never") e.showExplanations = "Explanations need correct answers to be shown";
  if (f.mode === "fixed" && f.questionIds.length === 0) e.questions = "Pick at least one question";
  if (f.mode === "random" && f.bankIds.length === 0) e.questions = "Pick at least one bank";
  if (f.mode === "random" && !(f.count >= 1)) e.questions = "Choose how many questions to draw";
  return e;
};

export default function ExamEditor() {
  const { examId } = useParams();
  const editing = !!examId;
  const navigate = useNavigate();
  const [form, setForm] = useState(DEFAULTS);
  const [courses, setCourses] = useState([]);
  const [banks, setBanks] = useState([]);
  const [bankQuestions, setBankQuestions] = useState({}); // bankId -> question list
  const [pickBank, setPickBank] = useState("");
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState({ type: "error", text: "" });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(editing);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([
      listInstructorCourses({ limit: 100 }).catch(() => ({ courses: [] })),
      listQuestionBanks().catch(() => ({ banks: [] })),
      editing ? getExam(examId) : Promise.resolve(null),
    ]).then(([c, b, ex]) => {
      if (!alive) return;
      setCourses(c.courses || []);
      setBanks(b.banks || []);
      if (ex) {
        const cfg = ex.exam.config;
        setAttempts(ex.exam.attempts || 0);
        setForm({
          ...DEFAULTS, ...cfg,
          startsAt: toLocal(cfg.startsAt), endsAt: toLocal(cfg.endsAt),
          negativeEnabled: cfg.negativeMarking.enabled, negativePenalty: cfg.negativeMarking.penalty,
          mode: cfg.selection.mode, questionIds: cfg.selection.questionIds, bankIds: cfg.selection.bankIds,
          count: cfg.selection.count || 5, difficulty: cfg.selection.difficulty, topic: cfg.selection.topic,
        });
      }
      setLoading(false);
    }).catch((err) => { if (alive) { setMessage({ type: "error", text: errorText(err, "Could not load the examination") }); setLoading(false); } });
    return () => { alive = false; };
  }, [editing, examId]);

  // load the questions of a bank once, when it is first opened in the picker
  useEffect(() => {
    if (!pickBank || bankQuestions[pickBank]) return;
    let alive = true;
    listBankQuestions(pickBank, { limit: 100 }).then((r) => { if (alive) setBankQuestions((m) => ({ ...m, [pickBank]: r.questions || [] })); })
      .catch(() => {});
    return () => { alive = false; };
  }, [pickBank, bankQuestions]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const locked = editing && attempts > 0;
  const picked = useMemo(() => new Set(form.questionIds), [form.questionIds]);
  const allQuestions = useMemo(() => Object.values(bankQuestions).flat(), [bankQuestions]);

  const toggleQuestion = (id) => set({ questionIds: picked.has(id) ? form.questionIds.filter((x) => x !== id) : [...form.questionIds, id] });
  const toggleBank = (id) => set({ bankIds: form.bankIds.includes(id) ? form.bankIds.filter((x) => x !== id) : [...form.bankIds, id] });

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) { setMessage({ type: "error", text: "Fix the highlighted fields" }); return; }
    setBusy(true); setMessage({ type: "error", text: "" });
    const body = {
      courseId: form.courseId, sectionName: form.sectionName.trim(), title: form.title.trim(), instructions: form.instructions,
      durationMinutes: Number(form.durationMinutes), totalMarks: Number(form.totalMarks), passingMarks: Number(form.passingMarks),
      maxAttempts: Number(form.maxAttempts), startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(),
      negativeMarking: { enabled: form.negativeEnabled, penalty: form.negativeEnabled ? Number(form.negativePenalty) : 0 },
      randomizeQuestions: form.randomizeQuestions, randomizeOptions: form.randomizeOptions,
      selection: form.mode === "fixed"
        ? { mode: "fixed", questionIds: form.questionIds }
        : { mode: "random", bankIds: form.bankIds, count: Number(form.count), difficulty: form.difficulty, topic: form.topic.trim() },
      showScore: form.showScore, showCorrectAnswers: form.showCorrectAnswers, showExplanations: form.showExplanations,
    };
    if (locked) { delete body.courseId; }
    try {
      if (editing) {
        await updateExam(examId, body);
        setMessage({ type: "success", text: "Saved" });
      } else {
        const r = await createExam(body);
        navigate(`/instructor/exams/${r.exam._id}/edit`, { replace: true, state: { created: true } });
        return;
      }
    } catch (err) {
      setMessage({ type: "error", text: errorText(err) });
    } finally { setBusy(false); }
  };

  if (loading) return <p style={{ color: C.muted }}>Loading examination…</p>;

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div>
          <Link to="/instructor/exams" style={{ color: C.muted, fontSize: "0.85rem", textDecoration: "none" }}>← Examinations</Link>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800, marginTop: 4 }}>{editing ? "Edit examination" : "New examination"}</h1>
        </div>
        {editing && <Link to={`/instructor/exams/${examId}/preview`} style={{ color: C.primary }}>Preview →</Link>}
      </div>
      <Message type={message.type} text={message.text} />
      {locked && <Message type="error" text={`Students have started this examination (${attempts} attempt${attempts === 1 ? "" : "s"}). Questions, marks, duration and negative marking are locked.`} />}

      <form onSubmit={submit} style={{ display: "grid", gap: "1.25rem" }}>
        <Card>
          <h2 style={{ fontSize: "1rem", marginBottom: 12 }}>Basics</h2>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <Field label="Course" hint={errors.courseId}>
              <select style={inputStyle} value={form.courseId} disabled={editing} onChange={(e) => set({ courseId: e.target.value })}>
                <option value="">Choose a course</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
              </select>
            </Field>
            <Field label="Section (optional)" hint="Groups the exam with a lecture section">
              <input style={inputStyle} maxLength={100} value={form.sectionName} onChange={(e) => set({ sectionName: e.target.value })} placeholder="e.g. Basics" />
            </Field>
            <Field label="Title" hint={errors.title}><input style={inputStyle} maxLength={150} value={form.title} onChange={(e) => set({ title: e.target.value })} /></Field>
          </div>
          <Field label="Instructions for students" style={{ marginTop: 12 }}><textarea style={{ ...inputStyle, minHeight: 90 }} maxLength={5000} value={form.instructions} onChange={(e) => set({ instructions: e.target.value })} /></Field>
        </Card>

        <Card>
          <h2 style={{ fontSize: "1rem", marginBottom: 12 }}>Timing, marks and attempts</h2>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
            <Field label="Starts" hint={errors.startsAt}><input type="datetime-local" style={inputStyle} value={form.startsAt} onChange={(e) => set({ startsAt: e.target.value })} /></Field>
            <Field label="Ends" hint={errors.endsAt}><input type="datetime-local" style={inputStyle} value={form.endsAt} onChange={(e) => set({ endsAt: e.target.value })} /></Field>
            <Field label="Duration (minutes)" hint={errors.durationMinutes}><input type="number" min="1" max="600" style={inputStyle} disabled={locked} value={form.durationMinutes} onChange={(e) => set({ durationMinutes: e.target.value })} /></Field>
            <Field label="Total marks" hint={errors.totalMarks}><input type="number" min="1" max="10000" style={inputStyle} disabled={locked} value={form.totalMarks} onChange={(e) => set({ totalMarks: e.target.value })} /></Field>
            <Field label="Passing marks" hint={errors.passingMarks}><input type="number" min="0" style={inputStyle} disabled={locked} value={form.passingMarks} onChange={(e) => set({ passingMarks: e.target.value })} /></Field>
            <Field label="Maximum attempts" hint="Students get this many tries"><input type="number" min="1" max="20" style={inputStyle} value={form.maxAttempts} onChange={(e) => set({ maxAttempts: e.target.value })} /></Field>
          </div>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 14, color: C.text, fontSize: "0.9rem" }}>
            <label><input type="checkbox" disabled={locked} checked={form.negativeEnabled} onChange={(e) => set({ negativeEnabled: e.target.checked })} /> Negative marking</label>
            {form.negativeEnabled && <label>Penalty per wrong answer <input type="number" min="0.1" max="100" step="0.25" style={{ ...inputStyle, width: 110, display: "inline-block" }} disabled={locked} value={form.negativePenalty} onChange={(e) => set({ negativePenalty: e.target.value })} /></label>}
            <label><input type="checkbox" disabled={locked} checked={form.randomizeQuestions} onChange={(e) => set({ randomizeQuestions: e.target.checked })} /> Randomize question order</label>
            <label><input type="checkbox" disabled={locked} checked={form.randomizeOptions} onChange={(e) => set({ randomizeOptions: e.target.checked })} /> Randomize answer options</label>
          </div>
          {errors.negativePenalty && <p style={{ color: "#fca5a5", fontSize: "0.82rem", marginTop: 6 }}>{errors.negativePenalty}</p>}
        </Card>

        <Card>
          <h2 style={{ fontSize: "1rem", marginBottom: 10 }}>Questions</h2>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", color: C.text, fontSize: "0.9rem", marginBottom: 12 }}>
            <label><input type="radio" name="mode" disabled={locked} checked={form.mode === "fixed"} onChange={() => set({ mode: "fixed" })} /> Fixed list (chosen questions)</label>
            <label><input type="radio" name="mode" disabled={locked} checked={form.mode === "random"} onChange={() => set({ mode: "random" })} /> Random draw from banks</label>
          </div>
          {errors.questions && <p style={{ color: "#fca5a5", fontSize: "0.85rem", marginBottom: 8 }}>{errors.questions}</p>}

          {form.mode === "fixed" ? (
            <div style={{ display: "grid", gap: 10 }}>
              <Field label="Bank to browse">
                <select style={inputStyle} value={pickBank} onChange={(e) => setPickBank(e.target.value)}>
                  <option value="">Choose a bank</option>
                  {banks.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                </select>
              </Field>
              {pickBank && (bankQuestions[pickBank] || []).map((q) => (
                <label key={q._id} style={{ display: "flex", gap: 10, alignItems: "flex-start", color: C.text, fontSize: "0.9rem", padding: "0.5rem 0", borderTop: `1px solid ${C.border}` }}>
                  <input type="checkbox" disabled={locked} checked={picked.has(q._id)} onChange={() => toggleQuestion(q._id)} style={{ marginTop: 3 }} />
                  <span style={{ flex: 1, minWidth: 0 }}>{q.prompt} <span style={{ color: C.muted }}>· {q.type === "multiple" ? "multiple" : "single"} · {q.marks} mark{q.marks === 1 ? "" : "s"}</span></span>
                </label>
              ))}
              <div style={{ color: C.muted, fontSize: "0.85rem" }}>{form.questionIds.length} question{form.questionIds.length === 1 ? "" : "s"} selected. Selected questions stay selected across bank changes.</div>
              {allQuestions.length === 0 && <div style={{ color: C.muted, fontSize: "0.85rem" }}>Open a bank above to add its questions.</div>}
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {banks.map((b) => (
                  <label key={b._id} style={{ color: C.text, fontSize: "0.9rem", border: `1px solid ${form.bankIds.includes(b._id) ? C.primary : C.border}`, borderRadius: 999, padding: "0.35rem 0.8rem" }}>
                    <input type="checkbox" disabled={locked} checked={form.bankIds.includes(b._id)} onChange={() => toggleBank(b._id)} /> {b.name}
                  </label>
                ))}
              </div>
              <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
                <Field label="Questions to draw"><input type="number" min="1" max="500" style={inputStyle} disabled={locked} value={form.count} onChange={(e) => set({ count: e.target.value })} /></Field>
                <Field label="Difficulty">
                  <select style={inputStyle} disabled={locked} value={form.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
                    <option value="any">Any</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
                  </select>
                </Field>
                <Field label="Topic (optional)"><input style={inputStyle} disabled={locked} maxLength={100} value={form.topic} onChange={(e) => set({ topic: e.target.value })} /></Field>
              </div>
              <div style={{ color: C.muted, fontSize: "0.85rem" }}>Each student gets a fresh draw when they start. The pool must have enough matching questions when you publish.</div>
            </div>
          )}
        </Card>

        <Card>
          <h2 style={{ fontSize: "1rem", marginBottom: 10 }}>Results shown to students</h2>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <label style={{ color: C.text, fontSize: "0.9rem" }}><input type="checkbox" checked={form.showScore} onChange={(e) => set({ showScore: e.target.checked })} /> Show score and pass/fail</label>
            <Field label="Correct answers">
              <select style={inputStyle} value={form.showCorrectAnswers} onChange={(e) => set({ showCorrectAnswers: e.target.value })}>
                <option value="after_submit">Right after submitting</option>
                <option value="after_end">After the exam window closes</option>
                <option value="never">Never</option>
              </select>
            </Field>
            <Field label="Explanations" hint={errors.showExplanations}>
              <label style={{ color: C.text, fontSize: "0.9rem" }}><input type="checkbox" checked={form.showExplanations} onChange={(e) => set({ showExplanations: e.target.checked })} /> Show explanations with the answers</label>
            </Field>
          </div>
        </Card>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create draft"}</Button>
          <Button variant="ghost" onClick={() => navigate("/instructor/exams")}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}

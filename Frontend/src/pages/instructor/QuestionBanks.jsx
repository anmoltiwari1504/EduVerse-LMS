import { useCallback, useEffect, useState } from "react";
import { Card, Button, Field, Message, Badge, Empty, Pager } from "./ui";
import { C, inputStyle, labelStyle, errorText } from "./theme";
import { listInstructorCourses } from "../../services/instructorService";
import {
  listQuestionBanks, createQuestionBank, updateQuestionBank, deleteQuestionBank,
  listBankQuestions, createQuestion, updateQuestion, deleteQuestion,
} from "../../services/examService";

const EMPTY_OPTIONS = [{ text: "", isCorrect: false }, { text: "", isCorrect: false }, { text: "", isCorrect: false }, { text: "", isCorrect: false }];
const EMPTY_Q = { prompt: "", description: "", explanation: "", type: "single", options: EMPTY_OPTIONS, difficulty: "medium", topic: "", category: "", marks: 1, isActive: true };

// mirrors the server rules so mistakes show before a save (the server checks again)
const checkQuestion = (q) => {
  const errs = {};
  if (!q.prompt.trim()) errs.prompt = "Write the question";
  const filled = q.options.filter((o) => o.text.trim());
  if (filled.length < 2) errs.options = "Add at least two options";
  const correct = q.options.filter((o) => o.text.trim() && o.isCorrect).length;
  if (q.type === "single" && correct !== 1) errs.options = "A single-answer question needs exactly one correct option";
  if (q.type === "multiple" && (correct < 2 || correct >= filled.length)) errs.options = "A multiple-answer question needs at least two correct options and one wrong option";
  if (!(Number(q.marks) >= 0.5)) errs.marks = "Marks must be at least 0.5";
  return errs;
};

export default function QuestionBanks() {
  const [banks, setBanks] = useState([]);
  const [courses, setCourses] = useState([]);
  const [bankId, setBankId] = useState("");
  const [bankForm, setBankForm] = useState({ name: "", description: "", courseId: "" });
  const [bankEditing, setBankEditing] = useState(false);
  const [filters, setFilters] = useState({ search: "", difficulty: "any", type: "any", topic: "", category: "", page: 1 });
  const [data, setData] = useState({ questions: [], topics: [], categories: [], pages: 1, total: 0 });
  const [form, setForm] = useState(null); // null = closed, { id?, ...question }
  const [formErrors, setFormErrors] = useState({});
  const [message, setMessage] = useState({ type: "error", text: "" });
  const [busy, setBusy] = useState(false);

  const loadBanks = useCallback(async () => {
    const r = await listQuestionBanks();
    setBanks(r.banks || []);
    return r.banks || [];
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([loadBanks(), listInstructorCourses({ limit: 100 }).catch(() => ({ courses: [] }))])
      .then(([list, c]) => {
        if (!alive) return;
        setCourses(c.courses || []);
        if (list.length) setBankId((cur) => cur || list[0]._id);
      })
      .catch((err) => alive && setMessage({ type: "error", text: errorText(err, "Could not load question banks") }));
    return () => { alive = false; };
  }, [loadBanks]);

  useEffect(() => {
    if (!bankId) return;
    let alive = true;
    listBankQuestions(bankId, { ...filters, limit: 20 })
      .then((r) => { if (alive) setData(r); })
      .catch((err) => alive && setMessage({ type: "error", text: errorText(err, "Could not load questions") }));
    return () => { alive = false; };
  }, [bankId, filters]);

  const bank = banks.find((b) => b._id === bankId);

  const saveBank = async (e) => {
    e.preventDefault();
    setBusy(true); setMessage({ type: "error", text: "" });
    try {
      const body = { name: bankForm.name.trim(), description: bankForm.description, courseId: bankForm.courseId || "" };
      if (bankEditing) await updateQuestionBank(bankId, body);
      else {
        const r = await createQuestionBank(body);
        setBankId(r.bank._id);
      }
      await loadBanks();
      setBankEditing(false);
      setBankForm({ name: "", description: "", courseId: "" });
      setMessage({ type: "success", text: bankEditing ? "Bank updated" : "Bank created" });
    } catch (err) {
      setMessage({ type: "error", text: errorText(err) });
    } finally { setBusy(false); }
  };

  const removeBank = async () => {
    if (!window.confirm("Delete this bank and all its questions? This is refused if an exam uses them.")) return;
    try {
      await deleteQuestionBank(bankId);
      const list = await loadBanks();
      setBankId(list[0]?._id || "");
      setMessage({ type: "success", text: "Bank deleted" });
    } catch (err) {
      setMessage({ type: "error", text: errorText(err) });
    }
  };

  const openNew = () => { setForm({ ...EMPTY_Q, options: EMPTY_OPTIONS.map((o) => ({ ...o })) }); setFormErrors({}); };
  const openEdit = (q) => {
    setForm({ id: q._id, prompt: q.prompt, description: q.description || "", explanation: q.explanation || "", type: q.type,
      options: q.options.map((o) => ({ text: o.text, isCorrect: !!o.isCorrect })), difficulty: q.difficulty, topic: q.topic, category: q.category, marks: q.marks, isActive: q.isActive });
    setFormErrors({});
  };

  const setOpt = (i, patch) => setForm((f) => ({ ...f, options: f.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) }));
  const setType = (type) => setForm((f) => ({
    ...f, type,
    // a single-answer question keeps only one correct option
    options: type === "single" ? f.options.map((o, i, arr) => ({ ...o, isCorrect: o.isCorrect && arr.findIndex((x) => x.isCorrect) === i })) : f.options,
  }));
  const toggleCorrect = (i) => setForm((f) => {
    if (f.type === "single") return { ...f, options: f.options.map((o, j) => ({ ...o, isCorrect: j === i })) };
    return { ...f, options: f.options.map((o, j) => (j === i ? { ...o, isCorrect: !o.isCorrect } : o)) };
  });

  const saveQuestion = async (e) => {
    e.preventDefault();
    const errs = checkQuestion(form);
    setFormErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const body = {
      prompt: form.prompt.trim(), description: form.description, explanation: form.explanation, type: form.type,
      options: form.options.filter((o) => o.text.trim()).map((o) => ({ text: o.text.trim(), isCorrect: !!o.isCorrect })),
      difficulty: form.difficulty, topic: form.topic.trim() || "General", category: form.category.trim() || "General",
      marks: Number(form.marks), isActive: !!form.isActive,
    };
    try {
      if (form.id) await updateQuestion(form.id, body);
      else await createQuestion(bankId, body);
      setForm(null);
      setFilters((f) => ({ ...f }));
      setMessage({ type: "success", text: form.id ? "Question updated" : "Question added" });
    } catch (err) {
      setMessage({ type: "error", text: errorText(err) });
    } finally { setBusy(false); }
  };

  const removeQuestion = async (q) => {
    if (!window.confirm("Delete this question?")) return;
    try {
      await deleteQuestion(q._id);
      setFilters((f) => ({ ...f }));
      setMessage({ type: "success", text: "Question deleted" });
    } catch (err) {
      setMessage({ type: "error", text: errorText(err) });
    }
  };

  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Question banks</h1>
        <p style={{ color: C.muted, fontSize: "0.9rem" }}>Build reusable MCQs. Exams draw from these banks, and answer keys stay on the server.</p>
      </div>
      <Message type={message.type} text={message.text} />

      <div style={{ display: "grid", gap: "1.25rem", gridTemplateColumns: "minmax(240px, 300px) 1fr", alignItems: "start" }} className="qb-grid">
        <Card>
          <div style={{ display: "grid", gap: 8 }}>
            {banks.length === 0 && <Empty>No banks yet. Create one below.</Empty>}
            {banks.map((b) => (
              <button key={b._id} type="button" onClick={() => { setBankId(b._id); setFilters({ search: "", difficulty: "any", type: "any", topic: "", category: "", page: 1 }); }}
                style={{ textAlign: "left", padding: "0.7rem 0.85rem", borderRadius: 10, cursor: "pointer", border: `1px solid ${b._id === bankId ? C.primary : C.border}`, background: b._id === bankId ? "rgba(129,140,248,0.12)" : "transparent", color: C.text }}>
                <div style={{ fontWeight: 600 }}>{b.name}</div>
                <div style={{ color: C.muted, fontSize: "0.78rem" }}>{b.questions} questions · {b.active} active</div>
              </button>
            ))}
          </div>
          <form onSubmit={saveBank} style={{ marginTop: 14, display: "grid", gap: 10, borderTop: `1px solid ${C.border}`, paddingTop: 14 }}>
            <strong style={{ fontSize: "0.9rem" }}>{bankEditing ? "Edit bank" : "New bank"}</strong>
            <Field label="Name"><input style={inputStyle} required maxLength={120} value={bankForm.name} onChange={(e) => setBankForm({ ...bankForm, name: e.target.value })} /></Field>
            <Field label="Description"><input style={inputStyle} maxLength={1000} value={bankForm.description} onChange={(e) => setBankForm({ ...bankForm, description: e.target.value })} /></Field>
            <Field label="Course (optional)">
              <select style={inputStyle} value={bankForm.courseId} onChange={(e) => setBankForm({ ...bankForm, courseId: e.target.value })}>
                <option value="">General (any course)</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
              </select>
            </Field>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Button type="submit" disabled={busy}>{bankEditing ? "Save bank" : "Create bank"}</Button>
              {bankEditing && <Button variant="ghost" onClick={() => { setBankEditing(false); setBankForm({ name: "", description: "", courseId: "" }); }}>Cancel</Button>}
              {!bankEditing && bank && <Button variant="ghost" onClick={() => { setBankEditing(true); setBankForm({ name: bank.name, description: bank.description || "", courseId: bank.courseId || "" }); }}>Edit selected</Button>}
            </div>
          </form>
          {bank && <Button variant="danger" style={{ marginTop: 12, width: "100%" }} onClick={removeBank}>Delete selected bank</Button>}
        </Card>

        <div style={{ display: "grid", gap: "1rem", minWidth: 0 }}>
          {!bank ? <Empty>Create or select a bank to manage its questions.</Empty> : (
            <>
              <Card>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
                  <strong>{bank.name} <span style={{ color: C.muted, fontWeight: 400, fontSize: "0.85rem" }}>· {data.total} matching</span></strong>
                  <Button onClick={openNew}>+ New question</Button>
                </div>
                <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
                  <input style={inputStyle} placeholder="Search prompts" value={filters.search} onChange={(e) => setFilter({ search: e.target.value })} aria-label="Search questions" />
                  <select style={inputStyle} value={filters.difficulty} onChange={(e) => setFilter({ difficulty: e.target.value })} aria-label="Difficulty">
                    <option value="any">Any difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
                  </select>
                  <select style={inputStyle} value={filters.type} onChange={(e) => setFilter({ type: e.target.value })} aria-label="Type">
                    <option value="any">Any type</option><option value="single">Single answer</option><option value="multiple">Multiple answers</option>
                  </select>
                  <select style={inputStyle} value={filters.topic} onChange={(e) => setFilter({ topic: e.target.value })} aria-label="Topic">
                    <option value="">All topics</option>{data.topics.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <select style={inputStyle} value={filters.category} onChange={(e) => setFilter({ category: e.target.value })} aria-label="Category">
                    <option value="">All categories</option>{data.categories.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </Card>

              {form && (
                <Card style={{ borderColor: C.primary }}>
                  <form onSubmit={saveQuestion} style={{ display: "grid", gap: 12 }}>
                    <strong>{form.id ? "Edit question" : "New question"}</strong>
                    <Field label="Question" hint={formErrors.prompt}><textarea style={{ ...inputStyle, minHeight: 70 }} maxLength={2000} value={form.prompt} onChange={(e) => setForm({ ...form, prompt: e.target.value })} /></Field>
                    <Field label="Description (optional context)"><textarea style={{ ...inputStyle, minHeight: 50 }} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
                    <div style={{ display: "flex", gap: 14, flexWrap: "wrap", color: C.text, fontSize: "0.9rem" }}>
                      <label><input type="radio" name="qtype" checked={form.type === "single"} onChange={() => setType("single")} /> Single correct answer</label>
                      <label><input type="radio" name="qtype" checked={form.type === "multiple"} onChange={() => setType("multiple")} /> Multiple correct answers</label>
                    </div>
                    <div style={{ display: "grid", gap: 8 }}>
                      <span style={labelStyle}>Options (tick the correct {form.type === "single" ? "one" : "ones"})</span>
                      {form.options.map((o, i) => (
                        <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <input type={form.type === "single" ? "radio" : "checkbox"} name="correct" aria-label={`Option ${i + 1} is correct`} checked={o.isCorrect} onChange={() => toggleCorrect(i)} />
                          <input style={{ ...inputStyle, flex: 1 }} placeholder={`Option ${i + 1}`} maxLength={500} value={o.text} onChange={(e) => setOpt(i, { text: e.target.value })} />
                          {form.options.length > 2 && <Button variant="ghost" onClick={() => setForm((f) => ({ ...f, options: f.options.filter((_, j) => j !== i) }))}>✕</Button>}
                        </div>
                      ))}
                      {formErrors.options && <span style={{ color: "#fca5a5", fontSize: "0.82rem" }}>{formErrors.options}</span>}
                      {form.options.length < 6 && <Button variant="ghost" onClick={() => setForm((f) => ({ ...f, options: [...f.options, { text: "", isCorrect: false }] }))}>+ Add option</Button>}
                    </div>
                    <Field label="Explanation (shown after results, if the exam allows)"><textarea style={{ ...inputStyle, minHeight: 50 }} maxLength={3000} value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} /></Field>
                    <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
                      <Field label="Difficulty"><select style={inputStyle} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></Field>
                      <Field label="Topic"><input style={inputStyle} maxLength={100} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} /></Field>
                      <Field label="Category"><input style={inputStyle} maxLength={100} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
                      <Field label="Marks" hint={formErrors.marks}><input type="number" min="0.5" max="100" step="0.5" style={inputStyle} value={form.marks} onChange={(e) => setForm({ ...form, marks: e.target.value })} /></Field>
                    </div>
                    <label style={{ color: C.text, fontSize: "0.9rem" }}><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active (available to exams)</label>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Button type="submit" disabled={busy}>{form.id ? "Save question" : "Add question"}</Button>
                      <Button variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
                    </div>
                  </form>
                </Card>
              )}

              {data.questions.length === 0 ? <Empty>No questions match these filters.</Empty> : data.questions.map((q) => (
                <Card key={q._id}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <div style={{ minWidth: 0, flex: "1 1 260px" }}>
                      <div style={{ fontWeight: 600, marginBottom: 6, overflowWrap: "anywhere" }}>{q.prompt}</div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: "0.78rem" }}>
                        <Badge tone={q.type === "multiple" ? "live" : "neutral"}>{q.type === "multiple" ? "Multiple answers" : "Single answer"}</Badge>
                        <Badge tone="neutral">{q.difficulty}</Badge>
                        <Badge tone="neutral">{q.topic}</Badge>
                        <Badge tone="neutral">{q.marks} mark{q.marks === 1 ? "" : "s"}</Badge>
                        {!q.isActive && <Badge tone="draft">Inactive</Badge>}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <Button variant="ghost" onClick={() => openEdit(q)}>Edit</Button>
                      <Button variant="danger" onClick={() => removeQuestion(q)}>Delete</Button>
                    </div>
                  </div>
                </Card>
              ))}
              <Pager page={filters.page} pages={data.pages} onChange={(p) => setFilters((f) => ({ ...f, page: p }))} />
            </>
          )}
        </div>
      </div>
      <style>{`@media (max-width: 760px) { .qb-grid { grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}

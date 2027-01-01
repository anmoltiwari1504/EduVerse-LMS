import { useCallback, useEffect, useMemo, useState } from "react";
import { createPlan, deletePlan, getPlanStats, listPlan, updatePlan } from "../../services/smartbookService";

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s, n) => {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const todayStr = () => ymd(new Date());
const errMsg = (e, fallback) => e?.response?.data?.message || fallback;
const hm = (min) => `${Math.floor(min / 60)}h ${min % 60}m`;

// Day / week (Monday start) / month ranges in the student's local calendar.
const rangeFor = (anchor, view) => {
  if (view === "day") return { from: anchor, to: anchor };
  if (view === "week") {
    const d = parseYmd(anchor);
    const offset = (d.getDay() + 6) % 7;
    const from = addDays(anchor, -offset);
    return { from, to: addDays(from, 6) };
  }
  const d = parseYmd(anchor);
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { from: ymd(first), to: ymd(last) };
};

export default function PlannerPanel() {
  const [anchor, setAnchor] = useState(todayStr());
  const [view, setView] = useState("week");
  const [entries, setEntries] = useState([]);
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState({ date: todayStr(), title: "", subject: "", plannedMinutes: 30 });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const range = useMemo(() => rangeFor(anchor, view), [anchor, view]);

  const load = useCallback(async () => {
    setError("");
    try {
      const tz = -new Date().getTimezoneOffset();
      const [p, s] = await Promise.all([listPlan(range.from, range.to), getPlanStats(range.from, range.to, tz)]);
      setEntries(p.entries);
      setStats(s.stats);
    } catch (e) {
      setError(errMsg(e, "Could not load the planner."));
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]);

  useEffect(() => {
    load();
  }, [load]);

  const shift = (dir) => {
    if (view === "day") setAnchor(addDays(anchor, dir));
    else if (view === "week") setAnchor(addDays(anchor, 7 * dir));
    else {
      const d = parseYmd(anchor);
      setAnchor(ymd(new Date(d.getFullYear(), d.getMonth() + dir, 1)));
    }
  };

  const add = async (e) => {
    e.preventDefault();
    try {
      await createPlan({ ...form, title: form.title.trim(), subject: form.subject.trim(), plannedMinutes: Number(form.plannedMinutes) });
      setForm({ ...form, title: "", subject: "" });
      load();
    } catch (err) {
      setError(errMsg(err, "Could not add the entry."));
    }
  };

  const toggle = async (en) => {
    try {
      await updatePlan(en.id, { done: !en.done });
      load();
    } catch (err) {
      setError(errMsg(err, "Could not update the entry."));
    }
  };

  const remove = async (en) => {
    if (!window.confirm(`Delete "${en.title}"?`)) return;
    try {
      await deletePlan(en.id);
      load();
    } catch (err) {
      setError(errMsg(err, "Could not delete the entry."));
    }
  };

  const grouped = useMemo(() => {
    const map = new Map();
    entries.forEach((en) => {
      if (!map.has(en.date)) map.set(en.date, []);
      map.get(en.date).push(en);
    });
    return [...map.entries()];
  }, [entries]);

  const maxDone = Math.max(1, ...(stats?.bySubject || []).map((s) => s.doneMinutes));

  return (
    <div className="sb-planner">
      {error && <p role="alert" className="sb-banner sb-banner--warn">{error}</p>}
      <div className="sb-toolbar-row">
        <div className="sb-tabs" role="group" aria-label="Planner view">
          {["day", "week", "month"].map((v) => (
            <button key={v} type="button" className={view === v ? "is-on" : ""} aria-pressed={view === v} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>
          ))}
        </div>
        <div className="sb-row-actions">
          <button type="button" className="sb-secondary" onClick={() => shift(-1)} aria-label="Previous period">←</button>
          <button type="button" className="sb-secondary" onClick={() => setAnchor(todayStr())}>Today</button>
          <button type="button" className="sb-secondary" onClick={() => shift(1)} aria-label="Next period">→</button>
        </div>
      </div>
      <p className="sb-muted">{range.from} to {range.to}</p>

      {stats && (
        <div className="sb-summary">
          <div className="sb-card sb-stat"><span className="sb-muted">Planned</span><strong>{hm(stats.planner.plannedMinutes)}</strong></div>
          <div className="sb-card sb-stat"><span className="sb-muted">Done</span><strong>{hm(stats.planner.doneMinutes)}</strong></div>
          <div className="sb-card sb-stat"><span className="sb-muted">Completion</span><strong>{stats.planner.completionRate}%</strong></div>
          <div className="sb-card sb-stat"><span className="sb-muted">Tasks completed</span><strong>{stats.tasksCompletedInRange}</strong></div>
        </div>
      )}

      <div className="sb-split">
        <div>
          {loading && <p className="sb-muted">Loading…</p>}
          {!loading && grouped.length === 0 && <p className="sb-muted">Nothing planned for this period.</p>}
          {grouped.map(([date, list]) => (
            <section key={date} className="sb-card sb-day">
              <h3 className="sb-subtitle">{parseYmd(date).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</h3>
              <ul className="sb-list">
                {list.map((en) => (
                  <li key={en.id} className={`sb-plan-row${en.done ? " is-done" : ""}`}>
                    <label className="sb-task-main">
                      <input type="checkbox" checked={en.done} onChange={() => toggle(en)} aria-label={`Mark ${en.title} as ${en.done ? "not done" : "done"}`} />
                      <span>{en.title}{en.subject ? ` · ${en.subject}` : ""} <span className="sb-muted">({en.plannedMinutes} min)</span></span>
                    </label>
                    <button type="button" className="sb-danger" onClick={() => remove(en)}>Delete</button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div>
          <form className="sb-card sb-form" onSubmit={add} aria-label="New planner entry">
            <h3 className="sb-subtitle">Add to plan</h3>
            <input required maxLength={200} placeholder="What will you study?" aria-label="Plan title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <input maxLength={80} placeholder="Subject (optional)" aria-label="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            <div className="sb-form-row">
              <label>Date
                <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </label>
              <label>Minutes
                <input type="number" min={0} max={1440} value={form.plannedMinutes} onChange={(e) => setForm({ ...form, plannedMinutes: e.target.value })} />
              </label>
            </div>
            <button type="submit">Add entry</button>
          </form>

          {stats && stats.bySubject.length > 0 && (
            <div className="sb-card">
              <h3 className="sb-subtitle">Time by subject</h3>
              <ul className="sb-list">
                {stats.bySubject.map((s) => (
                  <li key={s.subject || "general"}>
                    <span>{s.subject || "General"} · {hm(s.doneMinutes)} of {hm(s.plannedMinutes)}</span>
                    <div className="sb-bar" aria-hidden="true"><span style={{ width: `${Math.round((s.doneMinutes / maxDone) * 100)}%` }} /></div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {stats && (
            <div className="sb-card">
              <h3 className="sb-subtitle">Upcoming deadlines</h3>
              {stats.upcomingDeadlines.length === 0 && <p className="sb-muted">No deadlines in the next 7 days.</p>}
              <ul className="sb-list">
                {stats.upcomingDeadlines.map((t) => (
                  <li key={t.id}>{t.title} <span className="sb-muted">· {new Date(t.dueDate).toLocaleString()}</span></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

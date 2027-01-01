import { useCallback, useEffect, useState } from "react";
import {
  createTask, createTaskList, deleteTask, deleteTaskList, getTaskSummary, listTaskLists, listTasks,
  setTaskStatus, updateTask, updateTaskList,
} from "../../services/smartbookService";

const KINDS = [["subject", "Subject"], ["course", "Course"], ["project", "Project"], ["goal", "Goal"], ["personal", "Personal"]];
const PRIORITY_LABEL = { high: "High", medium: "Medium", low: "Low" };
const EMPTY_TASK = { title: "", description: "", listId: "", priority: "medium", dueDate: "", category: "", reminderAt: "" };
const EMPTY_LIST = { name: "", kind: "subject", color: "#0F766E" };
const errMsg = (e, fallback) => e?.response?.data?.message || fallback;

// datetime-local value <-> ISO string
const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

export default function TasksPanel() {
  const [lists, setLists] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState(null);
  const [filters, setFilters] = useState({ listId: "", status: "all", priority: "", overdue: false, sort: "due" });
  const [taskForm, setTaskForm] = useState(EMPTY_TASK);
  const [editingId, setEditingId] = useState(null);
  const [listForm, setListForm] = useState(EMPTY_LIST);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError("");
    try {
      const params = { sort: filters.sort };
      if (filters.listId) params.listId = filters.listId;
      if (filters.status !== "all") params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.overdue) params.overdue = "true";
      const [l, t, s] = await Promise.all([listTaskLists(), listTasks(params), getTaskSummary()]);
      setLists(l.lists);
      setTasks(t.tasks);
      setSummary(s.summary);
    } catch (e) {
      setError(errMsg(e, "Could not load tasks."));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const submitTask = async (e) => {
    e.preventDefault();
    const body = {
      title: taskForm.title.trim(),
      description: taskForm.description.trim(),
      priority: taskForm.priority,
      dueDate: fromLocalInput(taskForm.dueDate),
      category: taskForm.category.trim(),
      reminderAt: fromLocalInput(taskForm.reminderAt),
    };
    try {
      if (editingId) {
        const { listId, ...rest } = body;
        void listId;
        await updateTask(editingId, rest);
      } else {
        await createTask({ ...body, listId: taskForm.listId });
      }
      setTaskForm({ ...EMPTY_TASK, listId: taskForm.listId });
      setEditingId(null);
      load();
    } catch (err) {
      setError(errMsg(err, "Could not save the task."));
    }
  };

  const startEdit = (t) => {
    setEditingId(t.id);
    setTaskForm({
      title: t.title, description: t.description || "", listId: t.listId, priority: t.priority,
      dueDate: toLocalInput(t.dueDate), category: t.category || "", reminderAt: toLocalInput(t.reminderAt),
    });
  };

  const toggle = async (t) => {
    try {
      await setTaskStatus(t.id, t.status === "completed" ? "pending" : "completed");
      load();
    } catch (err) {
      setError(errMsg(err, "Could not update the task."));
    }
  };

  const removeTask = async (t) => {
    if (!window.confirm(`Delete task "${t.title}"?`)) return;
    try {
      await deleteTask(t.id);
      load();
    } catch (err) {
      setError(errMsg(err, "Could not delete the task."));
    }
  };

  const submitList = async (e) => {
    e.preventDefault();
    try {
      await createTaskList({ ...listForm, name: listForm.name.trim() });
      setListForm(EMPTY_LIST);
      load();
    } catch (err) {
      setError(errMsg(err, "Could not create the list."));
    }
  };

  const renameList = async (l) => {
    const name = window.prompt("List name", l.name);
    if (!name || !name.trim()) return;
    try {
      await updateTaskList(l.id, { name: name.trim() });
      load();
    } catch (err) {
      setError(errMsg(err, "Could not rename the list."));
    }
  };

  const removeList = async (l) => {
    if (!window.confirm(`Delete the list "${l.name}" and all its tasks?`)) return;
    try {
      await deleteTaskList(l.id);
      if (filters.listId === l.id) setFilters({ ...filters, listId: "" });
      load();
    } catch (err) {
      setError(errMsg(err, "Could not delete the list."));
    }
  };

  const now = Date.now();
  const cards = summary
    ? [
        ["Total", summary.total], ["Pending", summary.pending], ["Completed", summary.completed],
        ["Overdue", summary.overdue], ["Due in 7 days", summary.dueNextSevenDays], ["Completion", `${summary.completionRate}%`],
      ]
    : [];

  return (
    <div className="sb-tasks">
      {error && <p role="alert" className="sb-banner sb-banner--warn">{error}</p>}
      <div className="sb-summary">
        {cards.map(([label, value]) => (
          <div key={label} className="sb-card sb-stat"><span className="sb-muted">{label}</span><strong>{value}</strong></div>
        ))}
      </div>
      <p className="sb-muted sb-note">Reminders appear in your notifications bell when you open the app after the reminder time.</p>

      <div className="sb-split">
        <aside className="sb-card" aria-label="Task lists">
          <h3 className="sb-subtitle">Lists</h3>
          <ul className="sb-list">
            <li>
              <button type="button" className={!filters.listId ? "sb-link is-on" : "sb-link"} onClick={() => setFilters({ ...filters, listId: "" })}>All tasks</button>
            </li>
            {lists.map((l) => (
              <li key={l.id} className="sb-list-row">
                <button type="button" className={filters.listId === l.id ? "sb-link is-on" : "sb-link"} onClick={() => setFilters({ ...filters, listId: l.id })}>
                  <span className="sb-dot" style={{ background: l.color }} aria-hidden="true" /> {l.name} <span className="sb-muted">({l.pendingCount})</span>
                </button>
                <span className="sb-row-actions">
                  <button type="button" onClick={() => renameList(l)}>Rename</button>
                  <button type="button" className="sb-danger" onClick={() => removeList(l)}>Delete</button>
                </span>
              </li>
            ))}
          </ul>
          <form className="sb-form" onSubmit={submitList} aria-label="New task list">
            <input required maxLength={80} placeholder="List name" aria-label="List name" value={listForm.name} onChange={(e) => setListForm({ ...listForm, name: e.target.value })} />
            <div className="sb-form-row">
              <select aria-label="List kind" value={listForm.kind} onChange={(e) => setListForm({ ...listForm, kind: e.target.value })}>
                {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <input type="color" aria-label="List color" value={listForm.color} onChange={(e) => setListForm({ ...listForm, color: e.target.value })} />
            </div>
            <button type="submit">+ Add list</button>
          </form>
        </aside>

        <div>
          <form className="sb-card sb-form" onSubmit={submitTask} aria-label={editingId ? "Edit task" : "New task"}>
            <h3 className="sb-subtitle">{editingId ? "Edit task" : "New task"}</h3>
            {lists.length === 0 && <p className="sb-muted">Create a list first.</p>}
            <input required maxLength={200} placeholder="Task title" aria-label="Task title" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} />
            <textarea maxLength={2000} rows={2} placeholder="Description (optional)" aria-label="Task description" value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} />
            <div className="sb-form-row">
              <label>List
                <select required disabled={!!editingId || lists.length === 0} value={taskForm.listId} onChange={(e) => setTaskForm({ ...taskForm, listId: e.target.value })}>
                  <option value="">Choose…</option>
                  {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
              <label>Priority
                <select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}>
                  {["high", "medium", "low"].map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
                </select>
              </label>
              <label>Category
                <input maxLength={80} value={taskForm.category} onChange={(e) => setTaskForm({ ...taskForm, category: e.target.value })} />
              </label>
            </div>
            <div className="sb-form-row">
              <label>Due date
                <input type="datetime-local" value={taskForm.dueDate} onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })} />
              </label>
              <label>Reminder
                <input type="datetime-local" value={taskForm.reminderAt} onChange={(e) => setTaskForm({ ...taskForm, reminderAt: e.target.value })} />
              </label>
            </div>
            <div className="sb-banner-actions">
              <button type="submit" disabled={!editingId && !taskForm.listId}>{editingId ? "Save task" : "Add task"}</button>
              {editingId && <button type="button" className="sb-secondary" onClick={() => { setEditingId(null); setTaskForm(EMPTY_TASK); }}>Cancel</button>}
            </div>
          </form>

          <div className="sb-filters" role="group" aria-label="Task filters">
            <select aria-label="Status" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="all">All</option><option value="pending">Pending</option><option value="completed">Completed</option>
            </select>
            <select aria-label="Priority filter" value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
              <option value="">Any priority</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
            </select>
            <label className="sb-check"><input type="checkbox" checked={filters.overdue} onChange={(e) => setFilters({ ...filters, overdue: e.target.checked })} /> Overdue only</label>
            <select aria-label="Sort" value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })}>
              <option value="due">Sort: due date</option><option value="priority">Sort: priority</option><option value="created">Sort: newest</option>
            </select>
          </div>

          {loading && <p className="sb-muted">Loading…</p>}
          {!loading && tasks.length === 0 && <p className="sb-muted">No tasks match these filters.</p>}
          <ul className="sb-task-list">
            {tasks.map((t) => {
              const list = lists.find((l) => l.id === t.listId);
              const overdue = t.status === "pending" && t.dueDate && new Date(t.dueDate).getTime() < now;
              return (
                <li key={t.id} className={`sb-card sb-task${t.status === "completed" ? " is-done" : ""}`}>
                  <label className="sb-task-main">
                    <input type="checkbox" checked={t.status === "completed"} onChange={() => toggle(t)} aria-label={`Mark ${t.title} as ${t.status === "completed" ? "pending" : "completed"}`} />
                    <span>
                      <strong>{t.title}</strong>
                      <span className="sb-meta">
                        {list ? ` ${list.name} · ` : ""}{PRIORITY_LABEL[t.priority]}
                        {t.category ? ` · ${t.category}` : ""}
                        {t.dueDate ? ` · due ${new Date(t.dueDate).toLocaleString()}` : ""}
                        {t.reminderAt ? ` · reminder ${new Date(t.reminderAt).toLocaleString()}` : ""}
                      </span>
                      {overdue && <span className="sb-badge sb-badge--danger">Overdue</span>}
                    </span>
                  </label>
                  {t.description && <p className="sb-muted">{t.description}</p>}
                  <div className="sb-row-actions">
                    <button type="button" onClick={() => startEdit(t)}>Edit</button>
                    <button type="button" className="sb-danger" onClick={() => removeTask(t)}>Delete</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

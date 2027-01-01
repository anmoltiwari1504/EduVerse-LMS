import { useEffect, useState } from "react";
import NotebookView from "../../components/smartbook/NotebookView";
import NotebooksPanel from "../../components/smartbook/NotebooksPanel";
import PlannerPanel from "../../components/smartbook/PlannerPanel";
import PreferencesPanel from "../../components/smartbook/PreferencesPanel";
import TasksPanel from "../../components/smartbook/TasksPanel";
import { getPreferences } from "../../services/smartbookService";
import "../../styles/smartbook.css";

const TABS = [
  ["notebooks", "Notebooks"],
  ["tasks", "Tasks"],
  ["planner", "Planner"],
  ["settings", "Settings"],
];

export default function SmartBook() {
  const [tab, setTab] = useState("notebooks");
  const [notebookId, setNotebookId] = useState(null);
  const [prefs, setPrefs] = useState(null);

  useEffect(() => {
    getPreferences()
      .then((r) => setPrefs(r.preferences))
      .catch(() => setPrefs(null));
  }, []);

  return (
    <div className="sb-root">
      <header className="sb-header">
        <p className="sb-eyebrow">Student tools</p>
        <h1 className="sb-title">SmartBook</h1>
        <p className="sb-sub">Write notes on 3D notebook pages, track tasks, and plan your study time. Everything is saved to your account.</p>
      </header>

      <nav className="sb-tabs" aria-label="SmartBook sections">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? "is-on" : ""}
            aria-current={tab === key ? "page" : undefined}
            onClick={() => {
              setTab(key);
              setNotebookId(null);
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="sb-body">
        {tab === "notebooks" && (notebookId ? (
          <NotebookView key={notebookId} notebookId={notebookId} prefs={prefs} onBack={() => setNotebookId(null)} />
        ) : (
          <NotebooksPanel onOpen={setNotebookId} />
        ))}
        {tab === "tasks" && <TasksPanel />}
        {tab === "planner" && <PlannerPanel />}
        {tab === "settings" && <PreferencesPanel onChange={setPrefs} />}
      </div>
    </div>
  );
}

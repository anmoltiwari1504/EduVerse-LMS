import { NavLink, Outlet } from "react-router-dom";
import { InstructorGate } from "./ui";
import { C } from "./theme";

const TABS = [
  { to: "/instructor", label: "Overview", end: true },
  { to: "/instructor/courses", label: "Courses" },
  { to: "/instructor/students", label: "Students" },
  { to: "/instructor/assignments", label: "Assignments" },
  { to: "/instructor/question-banks", label: "Question banks" },
  { to: "/instructor/exams", label: "Exams" },
  { to: "/instructor/exam-analytics", label: "Exam analytics" },
  { to: "/instructor/analytics", label: "Analytics" },
  { to: "/instructor/ai-assistant", label: "AI Assistant" },
  { to: "/instructor/support", label: "Support" },
];

// Shared header with the instructor sections. Every page below it checks ownership on the server.
export default function InstructorLayout() {
  return (
    <section style={{ background: C.bg, minHeight: "100vh", padding: "7.5rem 1.25rem 4rem", color: C.text }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <nav aria-label="Instructor sections" style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, marginBottom: "1.5rem", borderBottom: `1px solid ${C.border}` }}>
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              style={({ isActive }) => ({
                padding: "0.7rem 1rem", textDecoration: "none", fontSize: "0.9rem", fontWeight: 600, whiteSpace: "nowrap",
                color: isActive ? C.primary : C.muted,
                borderBottom: isActive ? `2px solid ${C.primary}` : "2px solid transparent",
              })}
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
        <InstructorGate>
          <Outlet />
        </InstructorGate>
      </div>
    </section>
  );
}

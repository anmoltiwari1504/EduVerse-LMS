import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, Btn, Badge, T } from "../../pages/student/ui";
import {
  generateAiLearningPlan,
  getAiLearningInsights,
  updateAiPlanGoal,
} from "../../services/aiService";
import { AiErrorState } from "./AiComponents";

export default function AiLearningPathCard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [weeklyHours, setWeeklyHours] = useState(5);

  useEffect(() => {
    let alive = true;
    getAiLearningInsights()
      .then((res) => {
        if (!alive) return;
        setData(res);
        if (res.plan?.weeklyHours) setWeeklyHours(res.plan.weeklyHours);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  const handleGenerate = async (force = false) => {
    setError("");
    setGenerating(true);
    try {
      const res = await generateAiLearningPlan({ weeklyHours: Number(weeklyHours) || 5, forceRegenerate: force });
      setData((prev) => ({
        ...(prev || {}),
        plan: res.plan,
        profile: res.profile || prev?.profile,
      }));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not generate learning plan.");
    } finally {
      setGenerating(false);
    }
  };

  const toggleGoal = async (goalId, completed) => {
    setError("");
    try {
      const res = await updateAiPlanGoal(goalId, completed);
      setData((prev) => ({ ...(prev || {}), plan: res.plan }));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not update goal.");
    }
  };

  if (loading) return null;

  const plan = data?.plan;
  const insights = data?.insights || [];
  const weakTopics = data?.weakTopics || [];
  const nextLecture = data?.nextLectures?.[0];

  return (
    <Card style={{ marginTop: "1.4rem", display: "grid", gap: "1rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: T.text }}>✨ Personalized AI Learning Path</h2>
          <p style={{ fontSize: "0.82rem", color: T.muted, marginTop: 2 }}>
            Tailored study goals, revision suggestions, and next steps from your real progress.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <label style={{ fontSize: "0.78rem", color: T.muted, display: "inline-flex", alignItems: "center", gap: 6 }}>
            Hours/wk:
            <input
              type="number"
              min={1}
              max={60}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(e.target.value)}
              style={{ width: 58, padding: "0.3rem 0.5rem", borderRadius: 8, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text, fontFamily: "inherit" }}
            />
          </label>
          <Btn small onClick={() => handleGenerate(Boolean(plan))} disabled={generating}>
            {generating ? "Generating…" : plan ? "Regenerate Plan" : "Generate Weekly Plan"}
          </Btn>
        </div>
      </div>

      {error && <AiErrorState message={error} />}

      {insights.length > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          {insights.map((line, i) => (
            <div key={i} style={{ fontSize: "0.85rem", color: T.text, padding: "0.5rem 0.75rem", borderRadius: 10, background: "var(--bg)", border: `1px solid ${T.border}` }}>
              {line}
            </div>
          ))}
        </div>
      )}

      {weakTopics.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: "0.78rem", fontWeight: 700, color: T.muted }}>Needs revision:</span>
          {weakTopics.slice(0, 4).map((t) => (
            <Badge key={t.topic} kind="pending">
              {t.topic} ({t.accuracyPercent}%)
            </Badge>
          ))}
        </div>
      )}

      {nextLecture && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "0.7rem 0.9rem", borderRadius: 12, background: "var(--primary-soft)", border: "1px solid rgba(15, 118, 110,0.22)" }}>
          <div style={{ fontSize: "0.86rem", color: T.text }}>
            <strong>Next lesson:</strong> {nextLecture.title}{" "}
            <span style={{ color: T.muted }}>({nextLecture.courseTitle})</span>
          </div>
          {nextLecture.courseSlug && (
            <Link to={`/course/${nextLecture.courseSlug}/learn`} style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--primary)", textDecoration: "none" }}>
              Continue →
            </Link>
          )}
        </div>
      )}

      {plan && (
        <div style={{ display: "grid", gap: 10 }}>
          {plan.summary && (
            <div style={{ fontSize: "0.88rem", color: T.muted, lineHeight: 1.6 }}>{plan.summary}</div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", fontWeight: 600, color: T.text }}>
            <span>Weekly Plan Progress</span>
            <span style={{ color: "var(--primary)" }}>{plan.progressPercent || 0}%</span>
          </div>
          <div style={{ height: 7, borderRadius: 999, background: "var(--surface-subtle)", overflow: "hidden" }}>
            <div style={{ width: `${Math.min(100, Math.max(0, plan.progressPercent || 0))}%`, height: "100%", borderRadius: 999, background: T.grad }} />
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            {(plan.goals || []).map((g) => (
              <label
                key={g._id}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                  padding: "0.65rem 0.85rem",
                  borderRadius: 10,
                  border: `1px solid ${T.border}`,
                  background: g.completed ? "var(--success-soft)" : "var(--bg)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(g.completed)}
                  onChange={(e) => toggleGoal(g._id, e.target.checked)}
                  style={{ marginTop: 3 }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: "0.88rem", fontWeight: 600, textDecoration: g.completed ? "line-through" : "none", color: T.text }}>
                    {g.title}
                  </div>
                  {g.description && (
                    <div style={{ fontSize: "0.78rem", color: T.muted, marginTop: 2 }}>{g.description}</div>
                  )}
                  <div style={{ fontSize: "0.72rem", color: T.muted, marginTop: 3 }}>
                    {[g.courseTitle, `${g.estimatedMinutes || 30} min`, `Priority: ${g.priority}`].filter(Boolean).join(" · ")}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

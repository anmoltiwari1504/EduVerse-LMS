import { useCallback, useEffect, useState } from "react";
import { Badge, Btn, Card, Notice, PageHeader, StatCard, Table, T } from "./ui";
import {
  getAdminAiOverview,
  retryAiDocument,
  updateAdminAiSettings,
} from "../../services/aiService";

const FEATURE_LABELS = [
  ["tutor", "AI Personal Tutor"],
  ["rag", "RAG Course Search"],
  ["studyTools", "AI Summaries & Quizzes"],
  ["learningPath", "Personalized Learning Path"],
  ["instructorAssistant", "Instructor AI Assistant"],
];

export default function AdminAiManagement() {
  const [overview, setOverview] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ tone: "info", text: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminAiOverview();
      setOverview(res);
      setForm({
        globalEnabled: Boolean(res.settings?.globalEnabled),
        features: {
          tutor: res.settings?.features?.tutor ?? true,
          rag: res.settings?.features?.rag ?? true,
          studyTools: res.settings?.features?.studyTools ?? true,
          learningPath: res.settings?.features?.learningPath ?? true,
          instructorAssistant: res.settings?.features?.instructorAssistant ?? true,
        },
        dailyUserRequestLimit: res.settings?.dailyUserRequestLimit ?? 50,
        monthlyBudgetUsd: res.settings?.monthlyBudgetUsd ?? 25,
        maxInputChars: res.settings?.maxInputChars ?? 12000,
      });
    } catch (err) {
      setMsg({ tone: "error", text: err?.response?.data?.message || "Could not load AI management data." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    if (!form) return;
    setSaving(true);
    setMsg({ tone: "info", text: "" });
    try {
      await updateAdminAiSettings({
        globalEnabled: form.globalEnabled,
        features: form.features,
        dailyUserRequestLimit: Number(form.dailyUserRequestLimit),
        monthlyBudgetUsd: Number(form.monthlyBudgetUsd),
        maxInputChars: Number(form.maxInputChars),
      });
      setMsg({ tone: "success", text: "AI settings saved." });
      load();
    } catch (err) {
      setMsg({ tone: "error", text: err?.response?.data?.message || "Could not save AI settings." });
    } finally {
      setSaving(false);
    }
  };

  const handleRetryDoc = async (docId) => {
    try {
      await retryAiDocument(docId);
      setMsg({ tone: "success", text: "Document re-indexed successfully." });
      load();
    } catch (err) {
      setMsg({ tone: "error", text: err?.response?.data?.message || "Retry failed." });
    }
  };

  const totals = overview?.analytics?.totals || {};
  const status = overview?.status || {};

  return (
    <div>
      <PageHeader
        title="AI Management & Analytics"
        subtitle="Monitor OpenAI usage, estimated costs, feature availability, and failed document indexing."
        actions={<Btn variant="ghost" onClick={load} disabled={loading}>↻ Refresh</Btn>}
      />

      {msg.text && <Notice tone={msg.tone}>{msg.text}</Notice>}

      {!loading && !status.configured && (
        <Notice tone="warn">
          <strong>GEMINI_API_KEY is not configured</strong> on the backend environment. Normal LMS features continue working normally; AI endpoints return 503 until the key is added.
        </Notice>
      )}

      {loading && !overview ? (
        <Card><div style={{ color: T.muted, padding: "2rem", textAlign: "center" }}>Loading AI overview…</div></Card>
      ) : (
        <div style={{ display: "grid", gap: "1.25rem" }}>
          {/* Stats */}
          <div className="adm-grid-4">
            <StatCard label="Total Requests" value={totals.totalRequests ?? 0} delta={`${totals.dailyRequests ?? 0} today`} up icon="🤖" />
            <StatCard label="Monthly Requests" value={totals.monthlyRequests ?? 0} delta={`${totals.failedRequests ?? 0} failed`} up={(totals.failedRequests ?? 0) === 0} icon="📊" />
            <StatCard label="Input / Output Tokens" value={`${((totals.inputTokens ?? 0) + (totals.outputTokens ?? 0)).toLocaleString()}`} delta={`${(totals.outputTokens ?? 0).toLocaleString()} out`} up icon="🔤" />
            <StatCard label="Est. Monthly Cost" value={`$${(totals.monthlyEstimatedCostUsd ?? 0).toFixed(4)}`} delta={`$${(totals.estimatedCostUsd ?? 0).toFixed(4)} total`} up icon="💵" />
          </div>

          {/* Controls */}
          {form && (
            <Card style={{ display: "grid", gap: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                <h2 style={{ fontSize: "1.05rem", fontWeight: 700 }}>Feature Controls & Usage Limits</h2>
                <Badge kind={form.globalEnabled && status.configured ? "active" : "pending"}>
                  {form.globalEnabled && status.configured ? "AI Active" : "AI Inactive"}
                </Badge>
              </div>

              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.9rem", fontWeight: 600, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={form.globalEnabled}
                  onChange={(e) => setForm((f) => ({ ...f, globalEnabled: e.target.checked }))}
                />
                Enable EduVerse AI globally (kill-switch)
              </label>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                {FEATURE_LABELS.map(([key, label]) => (
                  <label key={key} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.86rem", color: T.text, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(form.features[key])}
                      onChange={(e) => setForm((f) => ({ ...f, features: { ...f.features, [key]: e.target.checked } }))}
                    />
                    {label}
                  </label>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", color: T.muted, fontWeight: 600 }}>
                  Daily requests / user
                  <input
                    className="adm-input"
                    type="number"
                    min={1}
                    max={10000}
                    value={form.dailyUserRequestLimit}
                    onChange={(e) => setForm((f) => ({ ...f, dailyUserRequestLimit: e.target.value }))}
                    style={{ padding: "0.5rem 0.75rem", borderRadius: 8, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text }}
                  />
                </label>

                <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", color: T.muted, fontWeight: 600 }}>
                  Monthly budget / user (USD)
                  <input
                    className="adm-input"
                    type="number"
                    min={0}
                    step="0.5"
                    value={form.monthlyBudgetUsd}
                    onChange={(e) => setForm((f) => ({ ...f, monthlyBudgetUsd: e.target.value }))}
                    style={{ padding: "0.5rem 0.75rem", borderRadius: 8, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text }}
                  />
                </label>

                <label style={{ display: "grid", gap: 4, fontSize: "0.78rem", color: T.muted, fontWeight: 600 }}>
                  Max input size (chars)
                  <input
                    className="adm-input"
                    type="number"
                    min={500}
                    max={50000}
                    value={form.maxInputChars}
                    onChange={(e) => setForm((f) => ({ ...f, maxInputChars: e.target.value }))}
                    style={{ padding: "0.5rem 0.75rem", borderRadius: 8, border: `1px solid ${T.border}`, background: "var(--bg)", color: T.text }}
                  />
                </label>
              </div>

              <div>
                <Btn onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Save AI Settings"}</Btn>
              </div>
            </Card>
          )}

          {/* Feature Breakdown */}
          {overview?.analytics?.byFeature?.length > 0 && (
            <Table
              columns={["Feature", "Requests", "Failed", "Input Tokens", "Output Tokens", "Est. Cost"]}
              rows={overview.analytics.byFeature.map((f) => [
                <strong key={f._id}>{f._id}</strong>,
                f.requests,
                f.failed,
                (f.inputTokens || 0).toLocaleString(),
                (f.outputTokens || 0).toLocaleString(),
                `$${Number(f.estimatedCostUsd || 0).toFixed(4)}`,
              ])}
            />
          )}

          {/* Top Users */}
          {overview?.analytics?.topUsers?.length > 0 && (
            <Table
              columns={["User", "Requests", "Tokens", "Est. Cost"]}
              rows={overview.analytics.topUsers.map((u) => [
                <span key={String(u.userId)}>{u.name || "User"} <span style={{ color: T.muted, fontSize: "0.78rem" }}>({u.email || "—"})</span></span>,
                u.requests,
                ((u.inputTokens || 0) + (u.outputTokens || 0)).toLocaleString(),
                `$${Number(u.estimatedCostUsd || 0).toFixed(4)}`,
              ])}
            />
          )}

          {/* Failed RAG Documents */}
          {overview?.analytics?.failedDocuments?.length > 0 && (
            <Card style={{ display: "grid", gap: 10 }}>
              <h2 style={{ fontSize: "1.05rem", fontWeight: 700 }}>Failed RAG Documents</h2>
              {overview.analytics.failedDocuments.map((d) => (
                <div key={d._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "0.6rem 0", borderTop: `1px solid ${T.border}` }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{d.title}</div>
                    <div style={{ fontSize: "0.78rem", color: T.red }}>{d.errorMessage || "Processing failed"}</div>
                  </div>
                  <Btn small variant="ghost" onClick={() => handleRetryDoc(d._id)}>Retry</Btn>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

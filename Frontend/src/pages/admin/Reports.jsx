import { useEffect, useState } from "react";
import { PageHeader, Toolbar, Card, Table, Btn, Notice, Input, SelectField, T, errMsg } from "./ui";
import { toast } from "react-toastify";
import { getReport, saveCsv } from "../../services/adminPhase5Service";

const iso = (d) => d.toISOString().slice(0, 10);
const TYPES = [
  { value: "overview", label: "Platform overview" }, { value: "users", label: "Users by role and status" },
  { value: "courses", label: "Courses" }, { value: "enrollments", label: "Enrolments by month" },
  { value: "performance", label: "Exam and assignment performance" }, { value: "engagement", label: "Engagement" },
  { value: "growth", label: "User and course growth" },
];

// Platform reports built from the database. Every table can be downloaded as CSV.
export default function Reports() {
  const [type, setType] = useState("overview");
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 365 * 86400000)));
  const [to, setTo] = useState(iso(new Date()));
  const [result, setResult] = useState(null); // { key, data, error } for the last finished request

  const key = `${type}|${from}|${to}`;
  useEffect(() => {
    const k = `${type}|${from}|${to}`;
    let live = true;
    getReport({ type, from, to })
      .then((d) => { if (live) setResult({ key: k, data: d, error: "" }); })
      .catch((e) => { if (live) setResult({ key: k, data: null, error: errMsg(e, "Could not build report") }); });
    return () => { live = false; };
  }, [type, from, to]);

  const current = result && result.key === key ? result : null;
  const loading = !current;
  const report = current?.data || null;
  const error = current?.error || "";

  const columns = report?.columns || [];
  const rows = (report?.rows || []).map((r) => columns.map((c) => {
    const v = r[c.key];
    return v === null || v === undefined ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v);
  }));
  const summary = report?.summary ? Object.entries(report.summary).filter(([k]) => k !== "note") : [];

  return (
    <>
      <PageHeader title="Reports" subtitle="Platform figures for a chosen period, downloadable as CSV."
        actions={<Btn variant="ghost" onClick={() => saveCsv("/anmol/reports/export", { type, from, to }, `report-${type}-${to}.csv`).catch((e) => toast.error(errMsg(e, "Export failed")))}>Download CSV</Btn>} />
      <Toolbar>
        <SelectField label="Report" value={type} onChange={setType} options={TYPES} />
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </Toolbar>
      {error && <Notice>{error}</Notice>}
      {loading && <Card><div style={{ color: T.muted }}>Building report…</div></Card>}
      {report && !loading && (
        <>
          {summary.length > 0 && (
            <div style={{ display: "flex", gap: "0.8rem", flexWrap: "wrap", margin: "0.5rem 0 1rem" }}>
              {summary.map(([k, v]) => (
                <Card key={k} pad="0.9rem 1.1rem"><div style={{ fontSize: "0.72rem", color: T.muted }}>{k.replace(/([A-Z])/g, " $1").toLowerCase()}</div><div style={{ fontWeight: 700 }}>{typeof v === "object" ? "—" : String(v)}</div></Card>
              ))}
            </div>
          )}
          {report.summary?.note && <div style={{ fontSize: "0.8rem", color: T.muted, marginBottom: 10 }}>{report.summary.note}</div>}
          {rows.length === 0 ? <Card><div style={{ color: T.muted }}>No data in this period.</div></Card>
            : <Table columns={columns.map((c) => c.label)} rows={rows} minWidth={600} />}
        </>
      )}
    </>
  );
}

import { useCallback, useEffect, useState } from "react";
import { PageHeader, Toolbar, Card, Table, Badge, Btn, Input, SelectField, Notice, Pager, T, money, fmtDate, errMsg } from "./ui";
import { toast } from "react-toastify";
import { listEnrollments, verifyEnrollment, cancelEnrollment, saveCsv } from "../../services/adminPhase5Service";

// Enrolments from the database. Cancelling changes revenue totals, so it asks for confirmation first.
export default function Enrollments() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ enrollments: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    return listEnrollments({ search: search.trim() || undefined, status: status || undefined, page, limit: 12 })
      .then((d) => { setData({ enrollments: d.enrollments || [], pages: d.pages || 1, total: d.total || 0 }); setError(""); })
      .catch((e) => setError(errMsg(e, "Could not load enrolments")))
      .finally(() => setLoading(false));
  }, [search, status, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, refresh]);

  const verify = async (e) => {
    try {
      await verifyEnrollment(e.id);
      toast.success("Enrollment verified & email sent to student");
      setRefresh((n) => n + 1);
    } catch (err) {
      toast.error(errMsg(err, "Could not verify enrolment"));
    }
  };

  const cancel = async (e) => {
    if (!window.confirm(`Cancel ${e.student?.name || "this"}'s enrolment in ${e.course?.title || "this course"}? This removes it from revenue totals.`)) return;
    try {
      await cancelEnrollment(e.id);
      toast.success("Enrolment cancelled");
      setRefresh((n) => n + 1);
    } catch (err) {
      toast.error(errMsg(err, "Could not cancel enrolment"));
    }
  };

  const rows = data.enrollments.map((e) => [
    <div><div style={{ fontWeight: 600 }}>{e.student?.name || "Deleted user"}</div><div style={{ fontSize: "0.75rem", color: T.muted }}>{e.student?.email}</div></div>,
    e.course?.title || "Deleted course",
    <span style={{ color: T.muted }}>{fmtDate(e.enrolledAt)}</span>,
    money(e.amount),
    <Badge>{e.status}</Badge>,
    e.status === "cancelled" ? (
      <span style={{ color: T.muted }}>—</span>
    ) : (
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {e.status === "pending" && (
          <Btn small onClick={() => verify(e)}>Verify &amp; Grant Access</Btn>
        )}
        <Btn small variant="danger" onClick={() => cancel(e)}>Cancel</Btn>
      </div>
    ),
  ]);

  return (
    <>
      <PageHeader title="Enrollments" subtitle="Track who joined which course."
        actions={<Btn variant="ghost" onClick={() => saveCsv("/anmol/enrollments/export", { search: search.trim() || undefined, status: status || undefined }, "enrollments.csv").catch((e) => toast.error(errMsg(e, "Export failed")))}>Export CSV</Btn>} />
      <Toolbar>
        <Input placeholder="Search student or course" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
        <SelectField value={status} onChange={(v) => { setPage(1); setStatus(v); }}
          options={[{ value: "", label: "All status" }, { value: "pending", label: "Pending" }, { value: "active", label: "Active" }, { value: "completed", label: "Completed" }, { value: "cancelled", label: "Cancelled" }]} />
      </Toolbar>
      {error && <Notice>{error}</Notice>}
      {loading ? <Card><div style={{ color: T.muted }}>Loading enrolments…</div></Card>
        : data.enrollments.length === 0 ? <Card><div style={{ color: T.muted }}>No enrolments match these filters.</div></Card>
        : <Table columns={["Student", "Course", "Enrolled on", "Amount", "Status", ""]} rows={rows} minWidth={820} />}
      <div style={{ marginTop: 12 }}><Pager page={page} pages={data.pages} total={data.total} onChange={setPage} /></div>
    </>
  );
}

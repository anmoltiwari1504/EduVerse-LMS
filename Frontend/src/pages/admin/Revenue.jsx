import { useEffect, useState } from "react";
import { PageHeader, Toolbar, Card, Table, Btn, Notice, StatCard, Input, SelectField, T, money, errMsg } from "./ui";
import { toast } from "react-toastify";
import { getRevenue, saveCsv } from "../../services/adminPhase5Service";

const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => new Date(Date.now() - n * 86400000);

// Revenue analytics from real enrolments and refund records. Commission and failed-payment figures are shown as unavailable when the system does not record them.
export default function Revenue() {
  const [granularity, setGranularity] = useState("day");
  const [from, setFrom] = useState(iso(daysAgo(30)));
  const [to, setTo] = useState(iso(new Date()));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const filters = { from, to, granularity };

  useEffect(() => {
    setLoading(true);
    getRevenue(filters)
      .then((d) => { setData(d); setError(""); })
      .catch((e) => setError(errMsg(e, "Could not load revenue")))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, granularity]);

  const exportCsv = (type) => saveCsv("/anmol/analytics/revenue/export", { ...filters, type }, `revenue-${type}-${to}.csv`)
    .catch((e) => toast.error(errMsg(e, "Export failed")));

  const s = data?.summary;
  const max = Math.max(1, ...(data?.series || []).map((x) => x.revenue));
  const seriesRows = (data?.series || []).slice(-30).reverse().map((x) => [x.period, x.sales, money(x.revenue), money(x.refundsApproved)]);
  const courseRows = (data?.courseWise || []).map((c) => [c.title, c.instructor, c.sales, money(c.revenue), money(c.refundsApproved)]);
  const instRows = (data?.instructorEarnings || []).map((i) => [i.instructor, i.courses, i.sales, money(i.grossRevenue)]);

  return (
    <>
      <PageHeader title="Revenue" subtitle="Paid enrolments, refunds and course earnings from real records."
        actions={<><Btn variant="ghost" onClick={() => exportCsv("series")}>Export series CSV</Btn><Btn variant="ghost" onClick={() => exportCsv("courses")}>Export courses CSV</Btn></>} />
      <Toolbar>
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <SelectField label="Group by" value={granularity} onChange={setGranularity} options={[{ value: "day", label: "Day (max 366 days)" }, { value: "month", label: "Month" }]} />
      </Toolbar>
      {error && <Notice>{error}</Notice>}
      {loading && !data && <Card><div style={{ color: T.muted }}>Loading revenue…</div></Card>}
      {s && (
        <>
          <div className="rs-auto-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "0.8rem", margin: "1rem 0" }}>
            <StatCard label="Gross revenue" value={money(s.grossRevenue)} />
            <StatCard label="Paid enrolments" value={s.paidEnrolments} />
            <StatCard label="Average order" value={money(s.averageOrderValue)} />
            <StatCard label="Approved refunds" value={money(s.refunds.approved.amount)} />
            <StatCard label="Net after refunds" value={money(s.netRevenueAfterApprovedRefunds)} />
            <StatCard label="Online payments" value={s.onlinePayments} />
          </div>

          <Card style={{ marginBottom: "1rem" }}>
            <div style={{ fontWeight: 600, marginBottom: 10 }}>Gross revenue by {granularity === "month" ? "month" : "day"}</div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 160, overflowX: "auto" }}>
              {data.series.map((x) => (
                <div key={x.period} title={`${x.period}: ${money(x.revenue)}`} style={{ flex: "1 0 10px", minWidth: 10, height: `${Math.max(2, (x.revenue / max) * 100)}%`, background: "linear-gradient(180deg,#818cf8,#4f46e5)", borderRadius: "4px 4px 0 0", opacity: x.revenue ? 1 : 0.2 }} />
              ))}
            </div>
            <div style={{ fontSize: "0.72rem", color: T.muted, marginTop: 6 }}>{data.series[0]?.period} → {data.series[data.series.length - 1]?.period}</div>
          </Card>

          <Card style={{ marginBottom: "1rem", fontSize: "0.86rem" }}>
            <div><b>Commission:</b> {s.commission.available ? "available" : `unavailable — ${s.commission.reason}`}</div>
            <div><b>Failed payments:</b> {s.failedPayments.available ? "available" : `unavailable — ${s.failedPayments.reason}`}</div>
            <div><b>Coupons:</b> {data.coupons.note}</div>
          </Card>

          <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", alignItems: "start" }}>
            <div>
              <div style={{ fontWeight: 600, margin: "0 0 8px" }}>Course-wise</div>
              {courseRows.length ? <Table columns={["Course", "Instructor", "Sales", "Gross", "Refunds"]} rows={courseRows} minWidth={520} /> : <Card><span style={{ color: T.muted }}>No paid enrolments in this period.</span></Card>}
            </div>
            <div>
              <div style={{ fontWeight: 600, margin: "0 0 8px" }}>Instructor earnings (gross)</div>
              {instRows.length ? <Table columns={["Instructor", "Courses", "Sales", "Gross"]} rows={instRows} minWidth={420} /> : <Card><span style={{ color: T.muted }}>No instructor earnings in this period.</span></Card>}
            </div>
          </div>

          <div style={{ fontWeight: 600, margin: "1rem 0 8px" }}>Recent periods</div>
          <Table columns={["Period", "Sales", "Gross", "Approved refunds"]} rows={seriesRows} minWidth={520} />
          <div style={{ fontSize: "0.75rem", color: T.muted, marginTop: 8 }}>Refund figures are grouped by the date the request was made.</div>
        </>
      )}
    </>
  );
}

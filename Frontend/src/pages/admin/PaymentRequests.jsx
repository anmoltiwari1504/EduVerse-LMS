import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  listPaymentRequests,
  approvePaymentRequest,
  rejectPaymentRequest,
} from "../../services/adminPhase5Service";
import { PageHeader, Toolbar, Card, Table, Badge, Btn, Input, SelectField, Notice, Pager, Modal, TextArea, T, money, fmtDate, errMsg } from "./ui";

const STATUS_BADGE = {
  PENDING_ADMIN_APPROVAL: "pending",
  APPROVED: "active",
  REJECTED: "rejected",
};

const STATUS_LABEL = {
  PENDING_ADMIN_APPROVAL: "Pending Approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export default function PaymentRequests() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ requests: [], pages: 1, total: 0, counts: { pending: 0, approved: 0, rejected: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    return listPaymentRequests({
      search: search.trim() || undefined,
      status: status || undefined,
      from: fromDate || undefined,
      to: toDate || undefined,
      page,
      limit: 15,
    })
      .then((d) => {
        setData({
          requests: d.requests || [],
          pages: d.pages || 1,
          total: d.total || 0,
          counts: d.counts || { pending: 0, approved: 0, rejected: 0 },
        });
        setError("");
      })
      .catch((e) => setError(errMsg(e, "Could not load payment requests")))
      .finally(() => setLoading(false));
  }, [search, status, fromDate, toDate, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const handleApprove = async (req) => {
    if (!window.confirm(`Approve payment for ${req.student?.name || "this student"} in “${req.course?.title || "course"}” and grant course access?`)) {
      return;
    }
    setBusyId(req.id);
    try {
      await approvePaymentRequest(req.id);
      toast.success("Payment approved & confirmation email sent");
      load();
    } catch (e) {
      toast.error(errMsg(e, "Could not approve payment request"));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmit = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      await rejectPaymentRequest(rejectTarget.id, rejectReason.trim());
      toast.success("Payment request rejected & student notified");
      setRejectTarget(null);
      setRejectReason("");
      load();
    } catch (e) {
      toast.error(errMsg(e, "Could not reject payment request"));
    } finally {
      setBusyId(null);
    }
  };

  const rows = data.requests.map((r) => [
    <div>
      <div style={{ fontWeight: 600 }}>{r.student?.name || "Deleted user"}</div>
      <div style={{ fontSize: "0.75rem", color: T.muted }}>{r.student?.email}</div>
    </div>,
    <div>
      <div style={{ fontWeight: 600 }}>{r.course?.title || "Deleted course"}</div>
      <div style={{ fontSize: "0.75rem", color: T.muted }}>
        Course Price: {money(r.course?.price ?? r.amount)}
        {r.couponCode ? ` · Coupon ${r.couponCode}` : ""}
      </div>
    </div>,
    <span style={{ fontWeight: 700 }}>{money(r.amount)}</span>,
    <div style={{ fontSize: "0.75rem", color: T.muted }}>
      <div>Pay: <code style={{ color: T.text }}>{r.razorpayPaymentId || "—"}</code></div>
      <div>Order: <code style={{ color: T.text }}>{r.razorpayOrderId || "—"}</code></div>
    </div>,
    <span style={{ color: T.muted }}>{fmtDate(r.verifiedAt)}</span>,
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <Badge kind="active">PAYMENT_VERIFIED</Badge>
      <Badge kind={STATUS_BADGE[r.approvalStatus] || "pending"}>
        {STATUS_LABEL[r.approvalStatus] || r.approvalStatus}
      </Badge>
    </div>,
    r.approvalStatus === "PENDING_ADMIN_APPROVAL" ? (
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <Btn small disabled={busyId === r.id} onClick={() => handleApprove(r)}>
          {busyId === r.id ? "Working…" : "Approve"}
        </Btn>
        <Btn small variant="danger" disabled={busyId === r.id} onClick={() => { setRejectTarget(r); setRejectReason(""); }}>
          Reject
        </Btn>
      </div>
    ) : (
      <div style={{ fontSize: "0.75rem", color: T.muted }}>
        {r.reviewedAt ? fmtDate(r.reviewedAt) : "Reviewed"}
        {r.rejectionReason ? <div style={{ color: "#fca5a5", marginTop: 2 }}>{r.rejectionReason}</div> : null}
      </div>
    ),
  ]);

  return (
    <>
      <PageHeader
        title="Payment Requests"
        subtitle="Verify Razorpay payments and approve or reject student course access."
      />

      <div className="adm-grid-4" style={{ marginBottom: "1rem" }}>
        <Card>
          <div style={{ fontSize: "0.78rem", color: T.muted }}>Pending Approval</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: T.amber }}>{data.counts.pending}</div>
        </Card>
        <Card>
          <div style={{ fontSize: "0.78rem", color: T.muted }}>Approved</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: T.green }}>{data.counts.approved}</div>
        </Card>
        <Card>
          <div style={{ fontSize: "0.78rem", color: T.muted }}>Rejected</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: T.red }}>{data.counts.rejected}</div>
        </Card>
        <Card>
          <div style={{ fontSize: "0.78rem", color: T.muted }}>Total Verified</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800 }}>{data.counts.pending + data.counts.approved + data.counts.rejected}</div>
        </Card>
      </div>

      <Toolbar>
        <Input
          placeholder="Search student, email, course, order or payment ID…"
          value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }}
        />
        <SelectField
          value={status}
          onChange={(v) => { setPage(1); setStatus(v); }}
          options={[
            { value: "", label: "All approval statuses" },
            { value: "PENDING_ADMIN_APPROVAL", label: "Pending Approval" },
            { value: "APPROVED", label: "Approved" },
            { value: "REJECTED", label: "Rejected" },
          ]}
        />
        <Input type="date" value={fromDate} onChange={(e) => { setPage(1); setFromDate(e.target.value); }} title="From date" />
        <Input type="date" value={toDate} onChange={(e) => { setPage(1); setToDate(e.target.value); }} title="To date" />
      </Toolbar>

      {error && <Notice>{error}</Notice>}

      {loading ? (
        <Card><div style={{ color: T.muted }}>Loading payment requests…</div></Card>
      ) : data.requests.length === 0 ? (
        <Card><div style={{ color: T.muted }}>No payment requests match these filters.</div></Card>
      ) : (
        <Table
          columns={["Student", "Course", "Paid", "Razorpay IDs", "Payment Date", "Status", "Action"]}
          rows={rows}
          minWidth={980}
        />
      )}

      <div style={{ marginTop: 12 }}>
        <Pager page={page} pages={data.pages} total={data.total} onChange={setPage} />
      </div>

      {rejectTarget && (
        <Modal
          title="Reject Payment Request"
          onClose={() => setRejectTarget(null)}
          footer={
            <>
              <Btn variant="ghost" onClick={() => setRejectTarget(null)}>Cancel</Btn>
              <Btn variant="danger" onClick={handleRejectSubmit} disabled={busyId === rejectTarget.id}>
                {busyId === rejectTarget.id ? "Rejecting…" : "Confirm Reject"}
              </Btn>
            </>
          }
        >
          <p style={{ color: T.muted, fontSize: "0.88rem", marginBottom: "0.9rem" }}>
            Rejecting <strong style={{ color: T.text }}>{rejectTarget.student?.name}</strong> for{" "}
            <strong style={{ color: T.text }}>{rejectTarget.course?.title}</strong> will deny course access and notify the student by email.
          </p>
          <TextArea
            label="Reason (optional)"
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejection…"
          />
        </Modal>
      )}
    </>
  );
}

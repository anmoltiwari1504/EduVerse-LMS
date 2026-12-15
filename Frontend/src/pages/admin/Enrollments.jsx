import { useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import { PageHeader, Toolbar, SearchInput, Select, Table, Badge, Btn, UserCell, Modal, T } from "./ui";
import API from "../../services/api";

export default function Enrollments() {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All status");
  const [selected, setSelected] = useState(null);

  const fetchEnrollments = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== "All status") params.status = statusFilter.toLowerCase();

      const { data } = await API.get("/anmol/enrollments", { params });
      setEnrollments(data.enrollments || []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load enrollments");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchEnrollments();
  }, [fetchEnrollments]);

  const handleCancel = async (e) => {
    if (!window.confirm(`Cancel enrollment for ${e.student?.name || "this student"}?`)) return;
    try {
      await API.put(`/anmol/enrollments/${e.id}/cancel`);
      toast.success("Enrollment cancelled");
      fetchEnrollments();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to cancel enrollment");
    }
  };

  const handleExportCSV = async () => {
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== "All status") params.status = statusFilter.toLowerCase();
      const res = await API.get("/anmol/enrollments/export", { params, responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = "enrollments.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to export enrollments");
    }
  };

  const rows = enrollments.map((e) => [
    <UserCell name={e.student?.name || "Deleted user"} sub={e.student?.email || "—"} />,
    e.course?.title || "Deleted course",
    <span style={{ color: T.muted }}>
      {e.enrolledAt ? new Date(e.enrolledAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}
    </span>,
    <Badge>{e.status}</Badge>,
    <div style={{ display: "flex", gap: 6 }}>
      <Btn small variant="ghost" onClick={() => setSelected(e)}>Details</Btn>
      {e.status !== "cancelled" && (
        <Btn small variant="danger" onClick={() => handleCancel(e)}>Cancel</Btn>
      )}
    </div>,
  ]);

  return (
    <>
      <PageHeader
        title="Enrollments"
        subtitle="Track who joined which course."
        actions={<Btn variant="ghost" onClick={handleExportCSV}>Export CSV</Btn>}
      />
      <Toolbar>
        <SearchInput
          placeholder="Search student or course…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          options={["All status", "Active", "Pending", "Completed", "Cancelled"]}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        />
      </Toolbar>

      {loading ? (
        <div style={{ color: T.muted, padding: "2rem", textAlign: "center" }}>Loading enrollments…</div>
      ) : (
        <Table columns={["Student", "Course", "Enrolled on", "Status", "Actions"]} rows={rows} minWidth={760} />
      )}

      {selected && (
        <Modal
          title="Enrollment details"
          onClose={() => setSelected(null)}
          footer={<Btn variant="ghost" onClick={() => setSelected(null)}>Close</Btn>}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", fontSize: "0.9rem" }}>
            <div><span style={{ color: T.muted }}>Student:</span> {selected.student?.name || "Deleted user"}</div>
            <div><span style={{ color: T.muted }}>Email:</span> {selected.student?.email || "—"}</div>
            <div><span style={{ color: T.muted }}>Course:</span> {selected.course?.title || "Deleted course"}</div>
            <div><span style={{ color: T.muted }}>Amount:</span> ₹{(Number(selected.amount) || 0).toLocaleString("en-IN")}</div>
            <div><span style={{ color: T.muted }}>Status:</span> <Badge>{selected.status}</Badge></div>
            <div>
              <span style={{ color: T.muted }}>Enrolled on:</span>{" "}
              {selected.enrolledAt ? new Date(selected.enrolledAt).toLocaleString("en-IN") : "—"}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

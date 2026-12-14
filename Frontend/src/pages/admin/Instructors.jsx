import { useState, useEffect, useCallback } from "react";
import { PageHeader, Card, Badge, Btn, Avatar, Toolbar, SearchInput, Select, T } from "./ui";
import { toast } from "react-toastify";
import API from "../../services/api";
import { instructors as fallbackInstructors } from "./adminData";

export default function Instructors() {
  const [instructorsList, setInstructorsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All status");

  const fetchInstructors = useCallback(async () => {
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== "All status") params.status = statusFilter.toLowerCase();

      const res = await API.get("/anmol/instructors", { params });
      if (res.data?.instructors) {
        setInstructorsList(res.data.instructors);
      }
    } catch (err) {
      console.warn("Using local fallback instructors:", err.message);
      setInstructorsList(fallbackInstructors);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchInstructors, 300);
    return () => clearTimeout(timer);
  }, [fetchInstructors]);

  const handleApprove = async (id) => {
    try {
      await API.post(`/anmol/instructors/${id}/approve`);
      toast.success("Instructor approved successfully!");
      fetchInstructors();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to approve instructor");
    }
  };

  const handleReject = async (id) => {
    try {
      await API.post(`/anmol/instructors/${id}/reject`);
      toast.success("Instructor application rejected");
      fetchInstructors();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to reject instructor");
    }
  };

  const handleToggleBlock = async (inst) => {
    const id = inst._id || inst.id;
    const isBlocked = inst.status === "blocked";
    try {
      if (isBlocked) {
        await API.put(`/anmol/users/${id}/unblock`);
        toast.success("Instructor unblocked");
      } else {
        await API.put(`/anmol/users/${id}/block`);
        toast.success("Instructor blocked");
      }
      fetchInstructors();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Action failed");
    }
  };

  const pending = instructorsList.filter((i) => i.status === "pending");

  return (
    <>
      <PageHeader
        title="Instructors"
        subtitle="Review applications and manage your teaching staff."
      />

      {pending.length > 0 && (
        <Card style={{ marginBottom: "1.4rem", borderColor: "rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.04)" }}>
          <div style={{ fontWeight: 700, marginBottom: "1rem" }}>
            ⏳ Pending applications <span style={{ color: T.amber }}>({pending.length})</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {pending.map((i) => {
              const id = i._id || i.id;
              const name = i.name || `${i.firstname || ""} ${i.lastname || ""}`.trim();
              const email = i.usermail || i.email;
              return (
                <div key={id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <Avatar name={name} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{name}</div>
                      <div style={{ color: T.muted, fontSize: "0.78rem" }}>
                        {email} · {i.expertise || "General"}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Btn small variant="success" onClick={() => handleApprove(id)}>Approve</Btn>
                    <Btn small variant="danger" onClick={() => handleReject(id)}>Reject</Btn>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Toolbar>
        <SearchInput
          placeholder="Search instructors…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          options={["All status", "Active", "Pending", "Blocked"]}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        />
      </Toolbar>

      {loading ? (
        <div style={{ color: T.muted, padding: "2rem", textAlign: "center" }}>Loading instructors…</div>
      ) : (
        <div className="adm-grid-cards rs-auto-grid">
          {instructorsList.map((i) => {
            const id = i._id || i.id;
            const name = i.name || `${i.firstname || ""} ${i.lastname || ""}`.trim();
            const email = i.usermail || i.email;
            return (
              <Card key={id} hover>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <Avatar name={name} size={52} />
                  <Badge>{i.status}</Badge>
                </div>
                <div style={{ fontWeight: 700, fontSize: "1.05rem", marginTop: "0.9rem" }}>{name}</div>
                <div style={{ color: T.muted, fontSize: "0.8rem" }}>{email}</div>
                <div style={{
                  display: "inline-block", marginTop: "0.7rem", padding: "0.2rem 0.6rem",
                  borderRadius: 6, fontSize: "0.72rem", fontWeight: 600, color: T.accentSoft,
                  background: "rgba(129,140,248,0.1)", border: "1px solid rgba(129,140,248,0.2)",
                }}>
                  {i.expertise || "Instructor"}
                </div>
                <div style={{ display: "flex", gap: "1.5rem", margin: "1rem 0", paddingTop: "1rem", borderTop: `1px solid ${T.border}` }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: "1.15rem" }}>{i.courses ?? 0}</div>
                    <div style={{ color: T.muted, fontSize: "0.72rem" }}>Courses</div>
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: "1.15rem" }}>{(i.students ?? 0).toLocaleString()}</div>
                    <div style={{ color: T.muted, fontSize: "0.72rem" }}>Students</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {i.status === "blocked" ? (
                    <Btn small variant="success" style={{ flex: 1, justifyContent: "center" }} onClick={() => handleToggleBlock(i)}>
                      Unblock
                    </Btn>
                  ) : (
                    <Btn small variant="danger" style={{ flex: 1, justifyContent: "center" }} onClick={() => handleToggleBlock(i)}>
                      Block
                    </Btn>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
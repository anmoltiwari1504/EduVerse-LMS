import { useState, useEffect, useCallback } from "react";
import { PageHeader, Toolbar, SearchInput, Select, Table, Badge, Btn, Modal, Input, T } from "./ui";
import { getAssignments, submitAssignment } from "../../services/studentService";
import { assignments as fallbackAssignments } from "./studentData";

export default function Assignments() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("All status");
  const [search, setSearch] = useState("");
  const [activeModal, setActiveModal] = useState(null); // assignment being submitted/viewed
  const [submissionContent, setSubmissionContent] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const fetchAssignments = useCallback(() => {
    const statusParam = statusFilter === "Pending" ? "pending" : statusFilter === "Submitted" ? "submitted" : statusFilter === "Missed" ? "missed" : "";
    getAssignments({ status: statusParam, search })
      .then((res) => {
        if (res?.assignments) setList(res.assignments);
        else setList(fallbackAssignments);
      })
      .catch(() => {
        setList(fallbackAssignments);
      })
      .finally(() => setLoading(false));
  }, [statusFilter, search]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeModal) return;
    setSubmitting(true);
    setFeedbackMsg("");
    try {
      await submitAssignment(activeModal.id || activeModal._id, {
        content: submissionContent,
        fileUrl,
      });
      setFeedbackMsg("Assignment submitted successfully!");
      setTimeout(() => {
        setActiveModal(null);
        setSubmissionContent("");
        setFileUrl("");
        setFeedbackMsg("");
        fetchAssignments();
      }, 1200);
    } catch (err) {
      setFeedbackMsg(err.response?.data?.message || err.message || "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  };

  const rows = list.map((a) => {
    const isPending = a.status === "pending";
    const dueDateStr = a.dueDate ? new Date(a.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : a.due;
    return [
      <span style={{ fontWeight: 600 }}>{a.title}</span>,
      <span style={{ color: T.muted }}>{a.course}</span>,
      <span style={{ color: T.muted }}>{dueDateStr}</span>,
      <Badge kind={a.status}>{a.status === "cancelled" || a.status === "missed" ? "Missed" : a.status === "completed" || a.status === "submitted" || a.status === "graded" ? "Submitted" : "Pending"}</Badge>,
      isPending ? (
        <Btn small onClick={() => { setActiveModal(a); setSubmissionContent(""); setFileUrl(""); setFeedbackMsg(""); }}>
          Submit
        </Btn>
      ) : (
        <Btn small variant="ghost" onClick={() => setActiveModal(a)}>
          View
        </Btn>
      ),
    ];
  });

  return (
    <>
      <PageHeader title="Assignments" subtitle="Stay on top of deadlines and track your coursework." />
      <Toolbar>
        <SearchInput
          placeholder="Search assignments…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          options={["All status", "Pending", "Submitted", "Missed"]}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        />
      </Toolbar>

      {loading ? (
        <div style={{ color: T.muted, padding: "2rem", textAlign: "center" }}>Loading assignments…</div>
      ) : (
        <Table columns={["Assignment", "Course", "Due date", "Status", "Action"]} rows={rows} minWidth={700} />
      )}

      {activeModal && (
        <Modal
          title={activeModal.status === "pending" ? `Submit: ${activeModal.title}` : `Details: ${activeModal.title}`}
          onClose={() => setActiveModal(null)}
          footer={
            activeModal.status === "pending" ? (
              <>
                <Btn variant="ghost" onClick={() => setActiveModal(null)}>Cancel</Btn>
                <Btn onClick={handleSubmit} disabled={submitting}>
                  {submitting ? "Submitting…" : "Submit assignment"}
                </Btn>
              </>
            ) : (
              <Btn variant="ghost" onClick={() => setActiveModal(null)}>Close</Btn>
            )
          }
        >
          {feedbackMsg && (
            <div style={{
              padding: "0.7rem",
              borderRadius: 8,
              marginBottom: "1rem",
              background: feedbackMsg.includes("success") ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
              color: feedbackMsg.includes("success") ? T.green : T.red,
              fontSize: "0.85rem",
            }}>
              {feedbackMsg}
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div style={{ fontSize: "0.85rem", color: T.muted }}>
              Course: <strong style={{ color: T.text }}>{activeModal.course}</strong>
            </div>
            {activeModal.description && (
              <div style={{ fontSize: "0.88rem", background: "rgba(255,255,255,0.03)", padding: "0.8rem", borderRadius: 8 }}>
                {activeModal.description}
              </div>
            )}

            {activeModal.status === "pending" ? (
              <>
                <label>
                  <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>
                    Your Solution / Notes
                  </span>
                  <textarea
                    className="adm-input"
                    rows={4}
                    placeholder="Describe your solution, paste code or write your answer here…"
                    value={submissionContent}
                    onChange={(e) => setSubmissionContent(e.target.value)}
                    style={{
                      width: "100%",
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: 8,
                      color: T.text,
                      fontFamily: "inherit",
                      fontSize: "0.85rem",
                      padding: "0.55rem 0.9rem",
                      outline: "none",
                    }}
                  />
                </label>
                <Input
                  label="GitHub / Project File URL"
                  placeholder="https://github.com/your-username/repo"
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                />
              </>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                <div style={{ fontSize: "0.85rem" }}>
                  Status: <Badge kind={activeModal.status}>{activeModal.status}</Badge>
                </div>
                {activeModal.grade !== null && activeModal.grade !== undefined && (
                  <div style={{ fontSize: "0.88rem", color: T.green, fontWeight: 600 }}>
                    Grade: {activeModal.grade} / {activeModal.maxScore || 100}
                  </div>
                )}
                {activeModal.feedback && (
                  <div style={{ fontSize: "0.82rem", color: T.muted, marginTop: 4 }}>
                    Feedback: {activeModal.feedback}
                  </div>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
import { PageHeader, Toolbar, SearchInput, Select, Table, Badge, Btn, UserCell, T } from "./ui";
import { enrollments } from "./adminData";

export default function Enrollments() {
  const rows = enrollments.map((e) => [
    <UserCell name={e.student} sub={`ID #${1000 + e.id}`} />,
    e.course,
    <span style={{ color: T.muted }}>{e.date}</span>,
    <Badge>{e.status}</Badge>,
    <div style={{ display: "flex", gap: 6 }}><Btn small variant="ghost">Details</Btn><Btn small variant="danger">Cancel</Btn></div>,
  ]);
  return (
    <>
      <PageHeader title="Enrollments" subtitle="Track who joined which course." actions={<Btn variant="ghost">Export CSV</Btn>} />
      <Toolbar>
        <SearchInput placeholder="Search student or course…" />
        <Select options={["All status", "Active", "Pending", "Completed", "Cancelled"]} />
      </Toolbar>
      <Table columns={["Student", "Course", "Enrolled on", "Status", "Actions"]} rows={rows} minWidth={760} />
    </>
  );
}

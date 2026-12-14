import { PageHeader, Card, Input, Btn, T } from "./ui";

function Toggle({ label, desc, on }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "0.8rem 0", borderBottom: `1px solid ${T.border}` }}>
      <div><div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{label}</div><div style={{ color: T.muted, fontSize: "0.78rem" }}>{desc}</div></div>
      <div style={{ width: 42, height: 24, borderRadius: 999, background: on ? T.grad : "rgba(255,255,255,0.12)", position: "relative", flexShrink: 0, cursor: "pointer" }}>
        <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: "50%", background: "#fff" }} />
      </div>
    </div>
  );
}

export default function Settings() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Platform and account preferences." actions={<Btn>Save changes</Btn>} />
      <div className="adm-grid-eq" style={{ alignItems: "start" }}>
        <Card>
          <div style={{ fontWeight: 700, marginBottom: "1rem" }}>Profile</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            <Input label="Name" defaultValue="Admin" />
            <Input label="Email" defaultValue="admin@eduverse.com" />
            <Input label="New password" type="password" placeholder="••••••••" />
          </div>
        </Card>
        <Card>
          <div style={{ fontWeight: 700, marginBottom: "0.4rem" }}>Platform</div>
          <Toggle label="Allow new registrations" desc="Visitors can create accounts" on />
          <Toggle label="Auto-approve instructors" desc="Skip the manual review step" />
          <Toggle label="Email notifications" desc="Alerts for new applications" on />
          <Toggle label="Maintenance mode" desc="Show a notice to all visitors" />
        </Card>
      </div>
    </>
  );
}

import { useState } from "react";
import { PageHeader, Toolbar, SearchInput, Select, Card, Badge, Btn, Modal, Input, T } from "./ui";
import { courses } from "./adminData";

const price = (n) => "₹" + n.toLocaleString("en-IN");

export default function Courses() {
  const [showForm, setShowForm] = useState(false);

  return (
    <>
      <PageHeader title="Courses" subtitle="Create, publish and organise your course catalogue."
        actions={<Btn onClick={() => setShowForm(true)}>+ Add course</Btn>} />
      <Toolbar>
        <SearchInput placeholder="Search courses…" />
        <Select options={["All categories", "Web", "DSA", "Design", "AI / ML", "Cloud"]} />
        <Select options={["All status", "Published", "Draft"]} />
      </Toolbar>

      <div className="adm-grid-cards rs-auto-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))" }}>
        {courses.map((c) => (
          <Card key={c.id} pad="0" hover style={{ overflow: "hidden" }}>
            <div style={{ aspectRatio: "16/9", position: "relative", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,rgba(79,70,229,0.15),rgba(124,58,237,0.1))" }}>
              <span style={{ fontSize: "2.5rem", opacity: 0.4 }}>📚</span>
              <span style={{ position: "absolute", top: 10, left: 10, padding: "0.25rem 0.6rem", borderRadius: 6, background: "rgba(10,10,18,0.8)", backdropFilter: "blur(10px)", fontSize: "0.7rem", fontWeight: 600, color: T.accentSoft, border: "1px solid rgba(129,140,248,0.2)" }}>{c.category}</span>
              <span style={{ position: "absolute", top: 10, right: 10 }}><Badge kind={c.published ? "published" : "draft"}>{c.published ? "Published" : "Draft"}</Badge></span>
            </div>
            <div style={{ padding: "1.2rem" }}>
              <div style={{ fontSize: "0.75rem", color: T.muted, marginBottom: 4 }}>👤 {c.instructor}</div>
              <div style={{ fontWeight: 600, fontSize: "1rem", lineHeight: 1.4, marginBottom: "0.9rem", minHeight: "2.8em" }}>{c.title}</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <span style={{ color: T.muted, fontSize: "0.78rem" }}>⏱ {c.duration} · 👥 {c.students.toLocaleString()}</span>
                <span style={{ fontSize: "1.1rem", fontWeight: 700, color: T.accent }}>{price(c.price)}</span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn small variant="ghost" style={{ flex: 1, justifyContent: "center" }}>Edit</Btn>
                <Btn small variant={c.published ? "ghost" : "success"} style={{ flex: 1, justifyContent: "center" }}>{c.published ? "Unpublish" : "Publish"}</Btn>
                <Btn small variant="danger">🗑</Btn>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {showForm && (
        <Modal title="Add new course" onClose={() => setShowForm(false)}
          footer={<><Btn variant="ghost" onClick={() => setShowForm(false)}>Cancel</Btn><Btn>Create course</Btn></>}>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            <Input label="Title" placeholder="e.g. Full-Stack Web Development" />
            <label>
              <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>Description</span>
              <textarea className="adm-input" rows={3} placeholder="What will students learn?" style={{ width: "100%", resize: "vertical", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, color: T.text, fontFamily: "inherit", fontSize: "0.85rem", padding: "0.55rem 0.9rem", outline: "none" }} />
            </label>
            <Input label="Thumbnail URL" placeholder="https://…" />
            <Input label="Instructor" placeholder="Instructor name" />
            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
              <Input label="Price (₹)" type="number" defaultValue={2999} />
              <Input label="Duration" placeholder="e.g. 40 hrs" />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: "0.85rem", cursor: "pointer" }}>
              <input type="checkbox" defaultChecked style={{ accentColor: "#7c3aed", width: 16, height: 16 }} /> Publish immediately
            </label>
          </div>
        </Modal>
      )}
    </>
  );
}

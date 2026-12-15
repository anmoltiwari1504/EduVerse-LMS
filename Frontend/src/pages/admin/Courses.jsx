import { useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import { PageHeader, Toolbar, SearchInput, Select, Card, Badge, Btn, Modal, Input, T } from "./ui";
import API from "../../services/api";

const price = (n) => "₹" + (Number(n) || 0).toLocaleString("en-IN");

const EMPTY_FORM = {
  title: "",
  description: "",
  thumbnail: "",
  instructor: "",
  category: "Web",
  level: "Beginner",
  price: 2999,
  duration: "",
  isPublished: true,
};

export default function Courses() {
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState(["Web", "DSA", "Design", "AI / ML", "Cloud"]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [statusFilter, setStatusFilter] = useState("All status");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (search.trim()) params.search = search.trim();
      if (categoryFilter !== "All categories") params.category = categoryFilter;
      if (statusFilter === "Published") params.status = "published";
      if (statusFilter === "Draft") params.status = "draft";

      const { data } = await API.get("/anmol/courses", { params });
      setCourses(data.courses || []);
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load courses");
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (course) => {
    setEditingId(course._id);
    setForm({
      title: course.title || "",
      description: course.description || "",
      thumbnail: course.thumbnail || "",
      instructor: course.instructor || "",
      category: course.category || "General",
      level: course.level || "Beginner",
      price: course.price ?? 0,
      duration: course.duration || "",
      isPublished: Boolean(course.isPublished),
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.description.trim() || !form.instructor.trim()) {
      toast.error("Title, description, and instructor are required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price) || 0,
      };
      if (editingId) {
        await API.put(`/anmol/courses/${editingId}`, payload);
        toast.success("Course updated");
      } else {
        await API.post("/anmol/courses", payload);
        toast.success("Course created");
      }
      setShowForm(false);
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save course");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (course) => {
    try {
      const action = course.isPublished ? "unpublish" : "publish";
      await API.put(`/anmol/courses/${course._id}/${action}`);
      toast.success(course.isPublished ? "Course unpublished" : "Course published");
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update publish status");
    }
  };

  const handleDelete = async (course) => {
    if (!window.confirm(`Delete "${course.title}"? This cannot be undone.`)) return;
    try {
      await API.delete(`/anmol/courses/${course._id}`);
      toast.success("Course deleted");
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete course");
    }
  };

  return (
    <>
      <PageHeader
        title="Courses"
        subtitle="Create, publish and organise your course catalogue."
        actions={<Btn onClick={openCreate}>+ Add course</Btn>}
      />
      <Toolbar>
        <SearchInput
          placeholder="Search courses…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          options={["All categories", ...categories]}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        />
        <Select
          options={["All status", "Published", "Draft"]}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        />
      </Toolbar>

      {loading ? (
        <div style={{ color: T.muted, padding: "2rem", textAlign: "center" }}>Loading courses…</div>
      ) : courses.length === 0 ? (
        <Card style={{ textAlign: "center", padding: "3rem", color: T.muted }}>
          No courses found.
        </Card>
      ) : (
        <div className="adm-grid-cards rs-auto-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))" }}>
          {courses.map((c) => (
            <Card key={c._id} pad="0" hover style={{ overflow: "hidden" }}>
              <div style={{ aspectRatio: "16/9", position: "relative", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,rgba(79,70,229,0.15),rgba(124,58,237,0.1))" }}>
                {c.thumbnail ? (
                  <img src={c.thumbnail} alt={c.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <span style={{ fontSize: "2.5rem", opacity: 0.4 }}>📚</span>
                )}
                <span style={{ position: "absolute", top: 10, left: 10, padding: "0.25rem 0.6rem", borderRadius: 6, background: "rgba(10,10,18,0.8)", backdropFilter: "blur(10px)", fontSize: "0.7rem", fontWeight: 600, color: T.accentSoft, border: "1px solid rgba(129,140,248,0.2)" }}>{c.category || "General"}</span>
                <span style={{ position: "absolute", top: 10, right: 10 }}><Badge kind={c.isPublished ? "published" : "draft"}>{c.isPublished ? "Published" : "Draft"}</Badge></span>
              </div>
              <div style={{ padding: "1.2rem" }}>
                <div style={{ fontSize: "0.75rem", color: T.muted, marginBottom: 4 }}>👤 {c.instructor}</div>
                <div style={{ fontWeight: 600, fontSize: "1rem", lineHeight: 1.4, marginBottom: "0.9rem", minHeight: "2.8em" }}>{c.title}</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                  <span style={{ color: T.muted, fontSize: "0.78rem" }}>⏱ {c.duration || "Self-paced"} · 👥 {(c.students || 0).toLocaleString()}</span>
                  <span style={{ fontSize: "1.1rem", fontWeight: 700, color: T.accent }}>{price(c.price)}</span>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Btn small variant="ghost" style={{ flex: 1, justifyContent: "center" }} onClick={() => openEdit(c)}>Edit</Btn>
                  <Btn small variant={c.isPublished ? "ghost" : "success"} style={{ flex: 1, justifyContent: "center" }} onClick={() => handleTogglePublish(c)}>
                    {c.isPublished ? "Unpublish" : "Publish"}
                  </Btn>
                  <Btn small variant="danger" onClick={() => handleDelete(c)}>🗑</Btn>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <Modal
          title={editingId ? "Edit course" : "Add new course"}
          onClose={() => setShowForm(false)}
          footer={
            <>
              <Btn variant="ghost" onClick={() => setShowForm(false)}>Cancel</Btn>
              <Btn onClick={handleSave} disabled={saving}>
                {saving ? "Saving…" : editingId ? "Save changes" : "Create course"}
              </Btn>
            </>
          }
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            <Input
              label="Title *"
              placeholder="e.g. Full-Stack Web Development"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <label>
              <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>Description *</span>
              <textarea
                className="adm-input"
                rows={3}
                placeholder="What will students learn?"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                style={{ width: "100%", resize: "vertical", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, color: T.text, fontFamily: "inherit", fontSize: "0.85rem", padding: "0.55rem 0.9rem", outline: "none" }}
              />
            </label>
            <Input
              label="Thumbnail URL"
              placeholder="https://…"
              value={form.thumbnail}
              onChange={(e) => setForm({ ...form, thumbnail: e.target.value })}
            />
            <Input
              label="Instructor *"
              placeholder="Instructor name"
              value={form.instructor}
              onChange={(e) => setForm({ ...form, instructor: e.target.value })}
            />
            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
              <Input
                label="Category"
                placeholder="Web"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
              <label>
                <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>Level</span>
                <Select
                  options={["Beginner", "Intermediate", "Advanced"]}
                  value={form.level}
                  onChange={(e) => setForm({ ...form, level: e.target.value })}
                  style={{ width: "100%" }}
                />
              </label>
            </div>
            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
              <Input
                label="Price (₹)"
                type="number"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
              <Input
                label="Duration"
                placeholder="e.g. 40 hrs"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
              />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: "0.85rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                style={{ accentColor: "#7c3aed", width: 16, height: 16 }}
              />
              Publish immediately
            </label>
          </div>
        </Modal>
      )}
    </>
  );
}

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { PageHeader, Toolbar, Card, Btn, Badge, Table, Modal, Input, SelectField, Pager, Notice, money, fmtDate, errMsg, T, field } from "./ui";
import {
  listCoupons, createCoupon, updateCoupon, setCouponStatus, deleteCoupon, previewCoupon, listAdminCourses,
} from "../../services/adminPhase5Service";

const STATUS_OPTIONS = [
  { value: "", label: "All status" }, { value: "active", label: "Active" }, { value: "disabled", label: "Disabled" }, { value: "expired", label: "Expired" },
];
const SCOPE_OPTIONS = [{ value: "", label: "All scopes" }, { value: "platform", label: "Platform-wide" }, { value: "course", label: "Single course" }];
const TYPE_OPTIONS = [{ value: "percentage", label: "Percentage (%)" }, { value: "fixed", label: "Fixed amount (₹)" }];
const EMPTY = { code: "", description: "", discountType: "percentage", discountValue: "", minPurchase: "0", scope: "platform", courseId: "", startsAt: "", expiresAt: "", usageLimit: "" };

// local date-time for <input type="datetime-local"> from an ISO string
const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const toIso = (local) => (local ? new Date(local).toISOString() : null);

const describe = (c) => (c.discountType === "percentage" ? `${c.discountValue}% off` : `${money(c.discountValue)} off`);

export default function Coupons() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [scope, setScope] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ coupons: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [courses, setCourses] = useState([]);
  const [editing, setEditing] = useState(null); // null | "new" | coupon
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState({ code: "", courseId: "" });
  const [previewResult, setPreviewResult] = useState(null);
  const [previewError, setPreviewError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    return listCoupons({ search: search.trim() || undefined, status: status || undefined, scope: scope || undefined, page, limit: 10 })
      .then((d) => { setData({ coupons: d.coupons || [], pages: d.pages || 1, total: d.total || 0 }); setError(""); })
      .catch((e) => setError(errMsg(e, "Could not load coupons")))
      .finally(() => setLoading(false));
  }, [search, status, scope, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, refresh]);

  useEffect(() => {
    listAdminCourses({ limit: 100, status: "published" })
      .then((d) => setCourses(d.courses || []))
      .catch(() => setCourses([]));
  }, []);

  const openNew = () => { setForm(EMPTY); setFormError(""); setEditing("new"); };
  const openEdit = (c) => {
    setForm({
      code: c.code, description: c.description || "", discountType: c.discountType, discountValue: String(c.discountValue),
      minPurchase: String(c.minPurchase ?? 0), scope: c.scope, courseId: c.courseId || "",
      startsAt: toLocalInput(c.startsAt), expiresAt: toLocalInput(c.expiresAt), usageLimit: c.usageLimit == null ? "" : String(c.usageLimit),
    });
    setFormError("");
    setEditing(c);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setFormError("");
    const body = {
      description: form.description.trim(),
      discountType: form.discountType,
      discountValue: Number(form.discountValue),
      minPurchase: Number(form.minPurchase || 0),
      scope: form.scope,
      courseId: form.scope === "course" ? form.courseId || null : null,
      startsAt: toIso(form.startsAt),
      expiresAt: toIso(form.expiresAt),
      usageLimit: form.usageLimit === "" ? null : Number(form.usageLimit),
    };
    try {
      if (editing === "new") {
        await createCoupon({ ...body, code: form.code.trim().toUpperCase() });
        toast.success("Coupon created");
      } else {
        await updateCoupon(editing.id, body);
        toast.success("Coupon updated");
      }
      setEditing(null);
      setRefresh((n) => n + 1);
    } catch (err) {
      setFormError(errMsg(err, "Could not save the coupon"));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (c) => {
    try {
      await setCouponStatus(c.id, !c.isActive);
      toast.success(c.isActive ? "Coupon disabled" : "Coupon enabled");
      setRefresh((n) => n + 1);
    } catch (err) {
      toast.error(errMsg(err, "Could not change the coupon"));
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}? This cannot be undone.`)) return;
    try {
      await deleteCoupon(c.id);
      toast.success("Coupon deleted");
      setRefresh((n) => n + 1);
    } catch (err) {
      toast.error(errMsg(err, "The coupon could not be deleted"));
    }
  };

  const runPreview = async (e) => {
    e.preventDefault();
    setPreviewError(""); setPreviewResult(null);
    if (!preview.code.trim() || !preview.courseId) return setPreviewError("Enter a code and choose a course");
    try {
      const d = await previewCoupon({ code: preview.code.trim(), courseId: preview.courseId });
      setPreviewResult(d);
    } catch (err) {
      setPreviewError(errMsg(err, "The preview could not be run"));
    }
  };

  const rows = data.coupons.map((c) => [
    <div><div style={{ fontWeight: 700, letterSpacing: "0.04em" }}>{c.code}</div><div style={{ color: T.muted, fontSize: "0.76rem" }}>{c.description || "—"}</div></div>,
    describe(c) + (c.minPurchase ? ` · min ${money(c.minPurchase)}` : ""),
    c.scope === "course" ? (c.courseTitle || "Course") : "Platform-wide",
    <span style={{ color: T.muted }}>{c.expiresAt ? fmtDate(c.expiresAt) : "No expiry"}</span>,
    `${c.usageCount}${c.usageLimit != null ? ` / ${c.usageLimit}` : ""}`,
    <Badge kind={c.status === "active" ? "active" : c.status === "disabled" ? "blocked" : "pending"}>{c.status}</Badge>,
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <Btn small variant="ghost" onClick={() => openEdit(c)}>Edit</Btn>
      <Btn small variant="ghost" onClick={() => toggle(c)}>{c.isActive ? "Disable" : "Enable"}</Btn>
      <Btn small variant="danger" disabled={c.usageCount > 0} title={c.usageCount > 0 ? "Used coupons cannot be deleted; disable instead" : "Delete"} onClick={() => remove(c)}>Delete</Btn>
    </div>,
  ]);

  const courseOptions = [{ value: "", label: "Choose a course" }, ...courses.map((c) => ({ value: c._id || c.id, label: c.title }))];

  return (
    <>
      <PageHeader title="Coupons" subtitle="Discount codes. Checkout redemption is not switched on yet, so usage stays at zero." actions={<Btn onClick={openNew}>+ New coupon</Btn>} />

      <Toolbar>
        <input className="adm-input" aria-label="Search codes" placeholder="Search code…" value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }} style={{ ...field, flex: "1 1 220px", maxWidth: 340 }} />
        <div style={{ minWidth: 160 }}><SelectField value={status} onChange={(v) => { setPage(1); setStatus(v); }} options={STATUS_OPTIONS} aria-label="Status" /></div>
        <div style={{ minWidth: 160 }}><SelectField value={scope} onChange={(v) => { setPage(1); setScope(v); }} options={SCOPE_OPTIONS} aria-label="Scope" /></div>
      </Toolbar>

      {error && <Notice>{error}</Notice>}
      {loading && <p role="status" style={{ color: T.muted, marginBottom: 10 }}>Loading coupons…</p>}
      {!loading && !error && data.coupons.length === 0 && <Card><p style={{ color: T.muted }}>No coupons match these filters.</p></Card>}
      {data.coupons.length > 0 && (
        <>
          <Table columns={["Code", "Discount", "Applies to", "Expires", "Used", "Status", "Actions"]} rows={rows} minWidth={980} />
          <Card pad="0" style={{ marginTop: 0, borderTop: "none" }}><Pager page={page} pages={data.pages} total={data.total} onChange={setPage} /></Card>
        </>
      )}

      <Card style={{ marginTop: "1.4rem" }}>
        <h2 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: 4 }}>Check a code</h2>
        <p style={{ color: T.muted, fontSize: "0.82rem", marginBottom: 12 }}>Shows what a code would do on a course. It does not use up the code.</p>
        <form onSubmit={runPreview} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, alignItems: "end" }}>
          <Input label="Code" value={preview.code} onChange={(e) => setPreview({ ...preview, code: e.target.value })} placeholder="e.g. SAVE10" />
          <SelectField label="Course" value={preview.courseId} onChange={(v) => setPreview({ ...preview, courseId: v })} options={courseOptions} />
          <Btn type="submit" style={{ justifyContent: "center" }}>Check</Btn>
        </form>
        {previewError && <div style={{ marginTop: 10 }}><Notice>{previewError}</Notice></div>}
        {previewResult && (
          <div role="status" style={{ marginTop: 12, fontSize: "0.9rem", color: previewResult.result.valid ? T.green : T.red }}>
            {previewResult.result.valid
              ? `${previewResult.code} on “${previewResult.course.title}”: ${money(previewResult.result.price)} − ${money(previewResult.result.discount)} = ${money(previewResult.result.finalPrice)}`
              : `${previewResult.code} cannot be used: ${previewResult.result.reason}`}
          </div>
        )}
      </Card>

      {editing && (
        <Modal title={editing === "new" ? "New coupon" : `Edit ${editing.code}`} onClose={() => setEditing(null)}
          footer={<><Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn><Btn type="submit" form="coupon-form" disabled={saving}>{saving ? "Saving…" : "Save coupon"}</Btn></>}>
          <form id="coupon-form" onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {formError && <Notice>{formError}</Notice>}
            {editing === "new" && <Input label="Code (letters, numbers, - and _; 3–32 characters)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required maxLength={32} />}
            {editing !== "new" && <div style={{ color: T.muted, fontSize: "0.82rem" }}>Code <strong style={{ color: T.text }}>{editing.code}</strong> cannot be changed.{editing.usageCount > 0 && ` Used ${editing.usageCount} time(s): the discount, scope and minimum are locked.`}</div>}
            <Input label="Description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={300} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
              <SelectField label="Discount type" value={form.discountType} onChange={(v) => setForm({ ...form, discountType: v })} options={TYPE_OPTIONS} />
              <Input label={form.discountType === "percentage" ? "Percent (1–100)" : "Amount (₹)"} type="number" min="0" step="0.01" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} required />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
              <SelectField label="Applies to" value={form.scope} onChange={(v) => setForm({ ...form, scope: v, courseId: v === "course" ? form.courseId : "" })} options={[{ value: "platform", label: "All courses" }, { value: "course", label: "One course" }]} />
              <Input label="Minimum purchase (₹)" type="number" min="0" value={form.minPurchase} onChange={(e) => setForm({ ...form, minPurchase: e.target.value })} />
            </div>
            {form.scope === "course" && <SelectField label="Course" value={form.courseId} onChange={(v) => setForm({ ...form, courseId: v })} options={courseOptions} />}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
              <Input label="Starts (optional)" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
              <Input label="Expires (optional)" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </div>
            <Input label="Usage limit (blank = unlimited)" type="number" min="1" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} />
          </form>
        </Modal>
      )}
    </>
  );
}

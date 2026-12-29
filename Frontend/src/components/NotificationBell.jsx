import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "../services/notificationService";

const POLL_MS = 60000;

function timeAgo(iso) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return new Date(iso).toLocaleDateString();
}

// Bell with unread count and a dropdown list. Shared by the admin and student headers.
export default function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef(null);
  const hasSession = Boolean(localStorage.getItem("token"));

  const load = useCallback(() => {
    if (!localStorage.getItem("token")) return;
    getNotifications()
      .then((res) => {
        setItems(res.notifications || []);
        setUnread(res.unreadCount || 0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!hasSession) return undefined;
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [hasSession, load]);

  // close on outside click or Escape
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      load();
      setLoading(false);
    }
  }

  async function markAll() {
    try {
      await markAllNotificationsRead();
      setItems((list) => list.map((n) => ({ ...n, read: true })));
      setUnread(0);
    } catch {
      /* keep the list as it is */
    }
  }

  async function openItem(n) {
    if (!n.read) {
      markNotificationRead(n._id).catch(() => {});
      setItems((list) => list.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  }

  if (!hasSession) return null;

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="true"
        aria-expanded={open}
        style={{ position: "relative", background: "none", border: "none", cursor: "pointer", fontSize: "1.15rem", padding: 4, color: "inherit" }}
      >
        🔔
        {unread > 0 && (
          <span style={{ position: "absolute", top: -4, right: -6, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 999, background: "#ef4444", color: "#fff", fontSize: "0.68rem", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div role="menu" style={{ position: "absolute", right: 0, top: "calc(100% + 10px)", width: 340, maxWidth: "calc(100vw - 2rem)", maxHeight: 420, overflowY: "auto", borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-lg)", zIndex: 130 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem 1rem", borderBottom: "1px solid var(--border)" }}>
            <span style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--text)" }}>Notifications</span>
            {unread > 0 && (
              <button type="button" onClick={markAll} style={{ background: "none", border: "none", color: "var(--primary)", fontSize: "0.78rem", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                Mark all as read
              </button>
            )}
          </div>

          {loading && items.length === 0 ? (
            <p style={{ padding: "1rem", color: "var(--muted)", fontSize: "0.85rem", margin: 0 }}>Loading…</p>
          ) : items.length === 0 ? (
            <p style={{ padding: "1rem", color: "var(--muted)", fontSize: "0.85rem", margin: 0 }}>No notifications yet.</p>
          ) : (
            items.map((n) => (
              <button
                key={n._id}
                type="button"
                role="menuitem"
                onClick={() => openItem(n)}
                style={{ display: "block", width: "100%", textAlign: "left", padding: "0.75rem 1rem", background: n.read ? "transparent" : "var(--primary-soft)", border: "none", borderBottom: "1px solid var(--border)", cursor: "pointer", fontFamily: "inherit", color: "var(--text)" }}
              >
                <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                  {!n.read && <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--primary)", marginTop: 6, flexShrink: 0 }} />}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "0.86rem", fontWeight: n.read ? 500 : 600 }}>{n.title}</div>
                    {n.message && <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 2, lineHeight: 1.5 }}>{n.message}</div>}
                    <div style={{ fontSize: "0.7rem", color: "var(--muted)", marginTop: 4 }}>{timeAgo(n.createdAt)}</div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

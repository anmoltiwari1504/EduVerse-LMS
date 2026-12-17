import { useState, useEffect, useCallback } from "react";
import { PageHeader, Toolbar, SearchInput, Select, Table, Badge, Btn, UserCell, Modal, Input, T } from "./ui";
import { toast } from "react-toastify";
import API from "../../services/api";

export default function Users() {
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All roles");
  const [statusFilter, setStatusFilter] = useState("All status");
  const [viewUser, setViewUser] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUser, setNewUser] = useState({
    firstname: "",
    lastname: "",
    usermail: "",
    password: "",
    role: "student",
    collegename: "",
    city: "",
  });

  const fetchUsers = useCallback(async () => {
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (roleFilter !== "All roles") params.role = roleFilter.toLowerCase();
      if (statusFilter !== "All status") params.status = statusFilter.toLowerCase();

      const res = await API.get("/anmol/users", { params });
      if (res.data?.users) {
        setUsersList(res.data.users);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not load users");
      setUsersList([]);
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  const handleToggleBlock = async (u) => {
    const id = u._id || u.id;
    const isBlocked = u.status === "blocked";
    try {
      if (isBlocked) {
        await API.put(`/anmol/users/${id}/unblock`);
        toast.success("User unblocked successfully");
      } else {
        await API.put(`/anmol/users/${id}/block`);
        toast.success("User blocked successfully");
      }
      fetchUsers();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Action failed");
    }
  };

  const handleSaveUser = async () => {
    if (!viewUser) return;
    const id = viewUser._id || viewUser.id;
    try {
      await API.put(`/anmol/users/${id}`, {
        firstname: viewUser.firstname,
        lastname: viewUser.lastname,
        usermail: viewUser.usermail || viewUser.email,
        collegename: viewUser.collegename || viewUser.college,
        city: viewUser.city,
      });
      toast.success("User details saved");
      setViewUser(null);
      fetchUsers();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save user");
    }
  };

  const handleCreateUser = async () => {
    if (!newUser.firstname || !newUser.lastname || !newUser.usermail || !newUser.password) {
      toast.error("Please fill in name, email, and password");
      return;
    }
    try {
      await API.post("/anmol/users", newUser);
      toast.success("User created successfully");
      setShowAddModal(false);
      setNewUser({
        firstname: "",
        lastname: "",
        usermail: "",
        password: "",
        role: "student",
        collegename: "",
        city: "",
      });
      fetchUsers();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create user");
    }
  };

  const handleExportCSV = async () => {
    try {
      const res = await API.get("/anmol/users/export", { responseType: "blob" });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = "users.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to export users");
    }
  };

  const rows = usersList.map((u) => {
    const name = u.name || `${u.firstname || ""} ${u.lastname || ""}`.trim() || "User";
    const email = u.usermail || u.email || "";
    const college = u.collegename || u.college || "—";
    const city = u.city || "—";
    const role = u.role || "student";
    const status = u.status || "active";
    const joined = u.createdAt ? new Date(u.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : u.joined || "—";

    return [
      <UserCell key="u" name={name} sub={email} />,
      <Badge key="r" kind={role}>{role}</Badge>,
      <span key="col" style={{ color: T.muted }}>{college}</span>,
      <span key="cit" style={{ color: T.muted }}>{city}</span>,
      <Badge key="st">{status}</Badge>,
      <span key="j" style={{ color: T.muted }}>{joined}</span>,
      <div key="act" style={{ display: "flex", gap: 6 }}>
        <Btn small variant="ghost" onClick={() => setViewUser(u)}>View</Btn>
        {status === "blocked" ? (
          <Btn small variant="success" onClick={() => handleToggleBlock(u)}>Unblock</Btn>
        ) : (
          <Btn small variant="danger" onClick={() => handleToggleBlock(u)}>Block</Btn>
        )}
      </div>,
    ];
  });

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Manage every student, instructor and admin account."
        actions={
          <>
            <Btn variant="ghost" onClick={handleExportCSV}>Export CSV</Btn>
            <Btn onClick={() => setShowAddModal(true)}>+ Add user</Btn>
          </>
        }
      />

      <Toolbar>
        <SearchInput
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          options={["All roles", "Student", "Instructor", "Admin"]}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        />
        <Select
          options={["All status", "Active", "Pending", "Blocked"]}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        />
      </Toolbar>

      {loading ? (
        <div style={{ color: T.muted, padding: "2rem", textAlign: "center" }}>Loading users…</div>
      ) : (
        <Table columns={["User", "Role", "College", "City", "Status", "Joined", "Actions"]} rows={rows} minWidth={900} />
      )}

      {/* Edit View Modal */}
      {viewUser && (
        <Modal
          title="User details"
          onClose={() => setViewUser(null)}
          footer={
            <>
              <Btn variant="ghost" onClick={() => setViewUser(null)}>Close</Btn>
              <Btn onClick={handleSaveUser}>Save changes</Btn>
            </>
          }
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.8rem" }}>
              <Input
                label="First name"
                value={viewUser.firstname || (viewUser.name ? viewUser.name.split(" ")[0] : "")}
                onChange={(e) => setViewUser({ ...viewUser, firstname: e.target.value })}
              />
              <Input
                label="Last name"
                value={viewUser.lastname || (viewUser.name ? viewUser.name.split(" ").slice(1).join(" ") : "")}
                onChange={(e) => setViewUser({ ...viewUser, lastname: e.target.value })}
              />
            </div>
            <Input
              label="Email"
              value={viewUser.usermail || viewUser.email}
              onChange={(e) => setViewUser({ ...viewUser, usermail: e.target.value, email: e.target.value })}
            />
            <Input
              label="College"
              value={viewUser.collegename || viewUser.college || ""}
              onChange={(e) => setViewUser({ ...viewUser, collegename: e.target.value, college: e.target.value })}
            />
            <Input
              label="City"
              value={viewUser.city || ""}
              onChange={(e) => setViewUser({ ...viewUser, city: e.target.value })}
            />
          </div>
        </Modal>
      )}

      {/* Add User Modal */}
      {showAddModal && (
        <Modal
          title="Add new user"
          onClose={() => setShowAddModal(false)}
          footer={
            <>
              <Btn variant="ghost" onClick={() => setShowAddModal(false)}>Cancel</Btn>
              <Btn onClick={handleCreateUser}>Create user</Btn>
            </>
          }
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.8rem" }}>
              <Input
                label="First name *"
                placeholder="Aman"
                value={newUser.firstname}
                onChange={(e) => setNewUser({ ...newUser, firstname: e.target.value })}
              />
              <Input
                label="Last name *"
                placeholder="Verma"
                value={newUser.lastname}
                onChange={(e) => setNewUser({ ...newUser, lastname: e.target.value })}
              />
            </div>
            <Input
              label="Email *"
              placeholder="aman@example.com"
              type="email"
              value={newUser.usermail}
              onChange={(e) => setNewUser({ ...newUser, usermail: e.target.value })}
            />
            <Input
              label="Password *"
              type="password"
              placeholder="Minimum 5 characters"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            />
            <div className="rs-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.8rem" }}>
              <label>
                <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>
                  Role
                </span>
                <Select
                  options={["Student", "Instructor", "Admin"]}
                  value={newUser.role.charAt(0).toUpperCase() + newUser.role.slice(1)}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value.toLowerCase() })}
                  style={{ width: "100%" }}
                />
              </label>
              <Input
                label="City"
                placeholder="Delhi"
                value={newUser.city}
                onChange={(e) => setNewUser({ ...newUser, city: e.target.value })}
              />
            </div>
            <Input
              label="College / Organization"
              placeholder="IIT Delhi"
              value={newUser.collegename}
              onChange={(e) => setNewUser({ ...newUser, collegename: e.target.value })}
            />
          </div>
        </Modal>
      )}
    </>
  );
}
import { useState, useEffect, useRef } from "react";
import { setStoredUser, fileUrl } from "../../utils/session";
import { PageHeader, Card, Input, Btn, Avatar, Select, T } from "./ui";
import { getProfile, updateProfile, changePassword, uploadAvatar } from "../../services/studentService";

export default function Profile() {
  const [profile, setProfile] = useState({
    firstname: "",
    lastname: "",
    usermail: "",
    userphone: "",
    dob: "",
    collegename: "",
    graduationcourse: "",
    city: "",
    edulevel: "UG",
    avatar: "",
  });
  const [photo, setPhoto] = useState({ file: null, preview: "" });
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef(null);
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    // 1. Preload from localStorage if available
    try {
      const stored = JSON.parse(localStorage.getItem("user") || "{}");
      if (stored.firstname || stored.usermail) {
        setProfile((p) => ({
          ...p,
          firstname: stored.firstname || "",
          lastname: stored.lastname || "",
          usermail: stored.usermail || "",
          userphone: stored.userphone || "",
          collegename: stored.collegename || "",
          graduationcourse: stored.graduationcourse || "",
          city: stored.city || "",
          edulevel: stored.edulevel || "UG",
          avatar: stored.avatar || "",
          dob: stored.dob ? stored.dob.split("T")[0] : "",
        }));
      }
    } catch {}

    // 2. Fetch fresh profile from API
    getProfile()
      .then((res) => {
        if (res?.user) {
          const u = res.user;
          setProfile({
            firstname: u.firstname || "",
            lastname: u.lastname || "",
            usermail: u.usermail || "",
            userphone: u.userphone || "",
            dob: u.dob ? u.dob.split("T")[0] : "",
            collegename: u.collegename || "",
            graduationcourse: u.graduationcourse || "",
            city: u.city || "",
            edulevel: u.edulevel || "UG",
            avatar: u.avatar || "",
          });
        }
      })
      .catch((err) => console.warn("Failed to fetch profile:", err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleProfileSave = async () => {
    setSaving(true);
    setMessage({ type: "", text: "" });
    try {
      const res = await updateProfile(profile);
      if (res?.user) {
        setStoredUser(res.user);
      }
      setMessage({ type: "success", text: "Profile details updated successfully!" });
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || err.message || "Failed to update profile" });
    } finally {
      setSaving(false);
    }
  };

  const handlePickPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage({ type: "error", text: "Please choose an image file." });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setMessage({ type: "error", text: "Image must be 2 MB or smaller." });
      return;
    }
    if (photo.preview) URL.revokeObjectURL(photo.preview);
    setPhoto({ file, preview: URL.createObjectURL(file) });
  };

  const cancelPhoto = () => {
    if (photo.preview) URL.revokeObjectURL(photo.preview);
    setPhoto({ file: null, preview: "" });
  };

  const handlePhotoUpload = async () => {
    if (!photo.file) return;
    setUploading(true);
    setMessage({ type: "", text: "" });
    try {
      const res = await uploadAvatar(photo.file);
      if (res?.user) {
        setProfile((p) => ({ ...p, avatar: res.user.avatar || "" }));
        setStoredUser(res.user);
      }
      cancelPhoto();
      setMessage({ type: "success", text: "Profile photo updated!" });
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || err.message || "Failed to upload photo" });
    } finally {
      setUploading(false);
    }
  };

  const handlePasswordChange = async () => {
    if (!passwords.currentPassword || !passwords.newPassword) {
      setMessage({ type: "error", text: "Please enter both current and new password." });
      return;
    }
    setPassLoading(true);
    setMessage({ type: "", text: "" });
    try {
      await changePassword(passwords);
      setPasswords({ currentPassword: "", newPassword: "" });
      setMessage({ type: "success", text: "Password changed successfully!" });
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.message || err.message || "Failed to change password" });
    } finally {
      setPassLoading(false);
    }
  };

  const fullName = `${profile.firstname} ${profile.lastname}`.trim() || "Student";

  return (
    <>
      <PageHeader
        title="Profile"
        subtitle="Manage your personal information and security settings."
        actions={
          <Btn onClick={handleProfileSave} disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Btn>
        }
      />

      {message.text && (
        <div style={{
          padding: "0.8rem 1.2rem",
          borderRadius: 10,
          marginBottom: "1.4rem",
          background: message.type === "success" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
          border: `1px solid ${message.type === "success" ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
          color: message.type === "success" ? T.green : T.red,
          fontSize: "0.9rem",
          fontWeight: 500,
        }}>
          {message.text}
        </div>
      )}

      <div className="adm-grid-2 rs-st-profile-grid" style={{ gridTemplateColumns: "1fr 2fr", alignItems: "start" }}>
        <Card style={{ textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <Avatar
              name={profile.firstname || "Student"}
              size={88}
              src={photo.preview || (profile.avatar ? fileUrl(profile.avatar) : undefined)}
            />
          </div>
          <div style={{ fontWeight: 700, fontSize: "1.1rem", marginTop: "0.9rem" }}>{fullName}</div>
          <div style={{ color: T.muted, fontSize: "0.82rem", marginBottom: "1rem", wordBreak: "break-all" }}>{profile.usermail}</div>

          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handlePickPhoto}
            style={{ display: "none" }}
          />

          {photo.file ? (
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "center", flexWrap: "wrap" }}>
              <Btn small onClick={handlePhotoUpload} disabled={uploading}>
                {uploading ? "Uploading…" : "Upload photo"}
              </Btn>
              <Btn variant="ghost" small onClick={cancelPhoto} disabled={uploading}>
                Cancel
              </Btn>
            </div>
          ) : (
            <Btn variant="ghost" small onClick={() => fileInput.current?.click()}>
              Change photo
            </Btn>
          )}
          <div style={{ color: T.muted, fontSize: "0.75rem", marginTop: "0.6rem" }}>JPG, PNG, WEBP or GIF · max 2 MB</div>
        </Card>

        <Card>
          <div style={{ fontWeight: 700, marginBottom: "1rem" }}>Personal details</div>
          <div className="rs-st-fields" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "0.9rem" }}>
            <Input
              label="First name"
              value={profile.firstname}
              onChange={(e) => setProfile({ ...profile, firstname: e.target.value })}
            />
            <Input
              label="Last name"
              value={profile.lastname}
              onChange={(e) => setProfile({ ...profile, lastname: e.target.value })}
            />
            <Input
              label="Email"
              value={profile.usermail}
              disabled
              style={{ opacity: 0.7, cursor: "not-allowed" }}
            />
            <Input
              label="Phone"
              value={profile.userphone}
              onChange={(e) => setProfile({ ...profile, userphone: e.target.value })}
              placeholder="+91 98765 43210"
            />
            <Input
              label="Date of birth"
              type="date"
              value={profile.dob}
              onChange={(e) => setProfile({ ...profile, dob: e.target.value })}
            />
            <Input
              label="College"
              value={profile.collegename}
              onChange={(e) => setProfile({ ...profile, collegename: e.target.value })}
              placeholder="e.g. IIT Delhi"
            />
            <Input
              label="Graduation course"
              value={profile.graduationcourse}
              onChange={(e) => setProfile({ ...profile, graduationcourse: e.target.value })}
              placeholder="e.g. B.Tech CSE"
            />
            <Input
              label="City"
              value={profile.city}
              onChange={(e) => setProfile({ ...profile, city: e.target.value })}
              placeholder="e.g. Delhi"
            />
            <label>
              <span style={{ display: "block", fontSize: "0.78rem", color: T.muted, marginBottom: 6, fontWeight: 500 }}>
                Education level
              </span>
              <Select
                options={["UG", "PG"]}
                value={profile.edulevel}
                onChange={(e) => setProfile({ ...profile, edulevel: e.target.value })}
                style={{ width: "100%" }}
              />
            </label>
          </div>

          <div style={{ fontWeight: 700, margin: "1.6rem 0 1rem" }}>Change password</div>
          <div className="rs-st-fields" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "0.9rem", alignItems: "end" }}>
            <Input
              label="Current password"
              type="password"
              placeholder="••••••••"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            />
            <Input
              label="New password"
              type="password"
              placeholder="••••••••"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            />
          </div>
          <div style={{ marginTop: "1rem" }}>
            <Btn variant="ghost" small onClick={handlePasswordChange} disabled={passLoading}>
              {passLoading ? "Updating password…" : "Update password"}
            </Btn>
          </div>
        </Card>
      </div>
    </>
  );
}
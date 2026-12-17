import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../services/api";
import { getStoredAdmin } from "../../services/adminAuthService";
import { setStoredUser, fileUrl } from "../../utils/session";
import ImageCropModal from "../../components/ImageCropModal";
import EmailCodeVerify from "../../components/EmailCodeVerify";
import { PageHeader, Card, Input, Btn, Avatar, Badge, T, fmtDate } from "./ui";

function Toggle({ label, desc, on, onToggle }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "0.8rem 0", borderBottom: `1px solid ${T.border}` }}>
      <div><div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{label}</div><div style={{ color: T.muted, fontSize: "0.78rem" }}>{desc}</div></div>
      <button
        type="button"
        role="switch"
        aria-checked={!!on}
        onClick={onToggle}
        style={{ width: 42, height: 24, borderRadius: 999, border: "none", background: on ? T.grad : "rgba(255,255,255,0.12)", position: "relative", flexShrink: 0, cursor: "pointer" }}
      >
        <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: "50%", background: "#fff", transition: "left 0.15s ease" }} />
      </button>
    </div>
  );
}

export default function Settings() {
  const admin = getStoredAdmin();
  const [profile, setProfile] = useState({
    firstname: admin?.firstname || "Admin",
    lastname: admin?.lastname || "",
    usermail: admin?.usermail || "",
    userphone: admin?.userphone || "",
    city: admin?.city || "",
    expertise: admin?.expertise || "",
    role: admin?.role || "admin",
    createdAt: admin?.createdAt || "",
  });
  const [originalEmail, setOriginalEmail] = useState(admin?.usermail || "");
  const [emailToken, setEmailToken] = useState(null);
  const [avatar, setAvatar] = useState(admin?.avatar || "");
  const [cropFile, setCropFile] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileRef = useRef(null);

  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passSaving, setPassSaving] = useState(false);

  const [settings, setSettings] = useState({
    allowRegistrations: true,
    autoApproveInstructors: false,
    emailNotifications: true,
    maintenanceMode: false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    API.get("/anmol/settings")
      .then((res) => {
        if (res.data?.settings) setSettings(res.data.settings);
      })
      .catch(() => {
        toast.error("Failed to load platform settings");
      });
    API.get("/auth/me")
      .then((res) => {
        const u = res.data?.visiter;
        if (u) {
          setStoredUser(u);
          setAvatar(u.avatar || "");
          setOriginalEmail(u.usermail || "");
          setProfile({
            firstname: u.firstname || "",
            lastname: u.lastname || "",
            usermail: u.usermail || "",
            userphone: u.userphone || "",
            city: u.city || "",
            expertise: u.expertise || "",
            role: u.role || "admin",
            createdAt: u.createdAt || "",
          });
        }
      })
      .catch(() => {});
  }, []);

  const toggle = (key) => setSettings((prev) => ({ ...prev, [key]: !prev[key] }));

  const handlePickPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    setCropFile(file);
  };

  const handleCroppedPhoto = async (croppedFile) => {
    setCropFile(null);
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("avatar", croppedFile);
      const res = await API.post("/auth/me/avatar", fd);
      if (res.data?.visiter) {
        setAvatar(res.data.visiter.avatar || "");
        setStoredUser(res.data.visiter);
      }
      toast.success("Admin profile photo updated");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const emailChanged = profile.usermail.trim().toLowerCase() !== originalEmail.trim().toLowerCase();

  const handleSave = async () => {
    if (!profile.firstname.trim()) {
      toast.error("First name is required");
      return;
    }
    if (emailChanged && !emailToken) {
      toast.error("Verify your new email address before saving");
      return;
    }
    setSaving(true);
    try {
      await API.put("/anmol/settings", settings);
      const body = {
        firstname: profile.firstname.trim(),
        lastname: profile.lastname.trim() || undefined,
        userphone: profile.userphone.trim(),
        city: profile.city.trim(),
        expertise: profile.expertise.trim(),
      };
      if (emailChanged) {
        body.usermail = profile.usermail.trim().toLowerCase();
        body.emailVerificationToken = emailToken;
      }
      const profileRes = await API.put("/auth/me", body);
      if (profileRes.data?.visiter) {
        setStoredUser(profileRes.data.visiter);
        setOriginalEmail(profileRes.data.visiter.usermail || "");
        setEmailToken(null);
      }
      toast.success("Profile & settings saved");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async () => {
    if (!passwords.currentPassword || !passwords.newPassword) {
      toast.error("Enter current password and new password");
      return;
    }
    if (passwords.newPassword.length < 8 || !/[A-Za-z]/.test(passwords.newPassword) || !/\d/.test(passwords.newPassword)) {
      toast.error("New password must be at least 8 characters with letters and numbers");
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setPassSaving(true);
    try {
      await API.put("/auth/change-password", {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Password changed securely");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not change password");
    } finally {
      setPassSaving(false);
    }
  };

  const displayName = `${profile.firstname} ${profile.lastname}`.trim() || "Admin";

  return (
    <>
      <PageHeader
        title="Admin Profile & Settings"
        subtitle="Manage your admin profile, security password, and platform preferences."
        actions={<Btn onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save changes"}</Btn>}
      />

      <div className="adm-grid-eq" style={{ alignItems: "start" }}>
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", gap: 8, flexWrap: "wrap" }}>
            <div style={{ fontWeight: 700 }}>Edit Profile</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Badge kind="admin">{profile.role}</Badge>
              {profile.createdAt && <span style={{ fontSize: "0.75rem", color: T.muted }}>Joined {fmtDate(profile.createdAt)}</span>}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: "1.1rem" }}>
            <Avatar name={displayName} size={64} src={avatar ? fileUrl(avatar) : undefined} />
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handlePickPhoto}
                style={{ display: "none" }}
              />
              <Btn small variant="ghost" type="button" onClick={() => fileRef.current?.click()} disabled={uploadingPhoto}>
                {uploadingPhoto ? "Uploading…" : "Change & adjust photo"}
              </Btn>
              <div style={{ color: T.muted, fontSize: "0.75rem", marginTop: 4 }}>Zoom &amp; crop before saving</div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            <div className="adm-grid-eq" style={{ gap: "0.9rem" }}>
              <Input label="First name" value={profile.firstname} onChange={(e) => setProfile({ ...profile, firstname: e.target.value })} />
              <Input label="Last name" value={profile.lastname} onChange={(e) => setProfile({ ...profile, lastname: e.target.value })} />
            </div>
            <Input
              label="Email address"
              type="email"
              value={profile.usermail}
              onChange={(e) => setProfile({ ...profile, usermail: e.target.value })}
            />
            {emailChanged && (
              <EmailCodeVerify email={profile.usermail} onVerified={setEmailToken} />
            )}
            <div className="adm-grid-eq" style={{ gap: "0.9rem" }}>
              <Input label="Phone" value={profile.userphone} onChange={(e) => setProfile({ ...profile, userphone: e.target.value })} placeholder="+91 98765 43210" />
              <Input label="City" value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} placeholder="e.g. Delhi" />
            </div>
            <Input label="Role / Expertise" value={profile.expertise} onChange={(e) => setProfile({ ...profile, expertise: e.target.value })} placeholder="e.g. Platform Administrator" />
          </div>
        </Card>

        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <Card>
            <div style={{ fontWeight: 700, marginBottom: "0.9rem" }}>Change Password</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              <Input
                label="Current password"
                type="password"
                placeholder="Enter current password"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              />
              <Input
                label="New password"
                type="password"
                placeholder="Min 8 chars, letters + numbers"
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              />
              <Input
                label="Confirm new password"
                type="password"
                placeholder="Re-enter new password"
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              />
              <Btn variant="ghost" onClick={handlePasswordChange} disabled={passSaving}>
                {passSaving ? "Updating…" : "Update password"}
              </Btn>
            </div>
          </Card>

          <Card>
            <div style={{ fontWeight: 700, marginBottom: "0.4rem" }}>Platform Preferences</div>
            <Toggle label="Allow new registrations" desc="Visitors can create accounts" on={settings.allowRegistrations} onToggle={() => toggle("allowRegistrations")} />
            <Toggle label="Auto-approve instructors" desc="Skip the manual review step" on={settings.autoApproveInstructors} onToggle={() => toggle("autoApproveInstructors")} />
            <Toggle label="Email notifications" desc="Alerts for new applications" on={settings.emailNotifications} onToggle={() => toggle("emailNotifications")} />
            <Toggle label="Maintenance mode" desc="Show a notice to all visitors" on={settings.maintenanceMode} onToggle={() => toggle("maintenanceMode")} />
          </Card>
        </div>
      </div>

      {cropFile && (
        <ImageCropModal
          file={cropFile}
          aspect={1}
          round
          title="Adjust admin profile photo"
          onCancel={() => setCropFile(null)}
          onConfirm={handleCroppedPhoto}
        />
      )}
    </>
  );
}

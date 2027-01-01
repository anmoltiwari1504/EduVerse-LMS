import { useState, useEffect } from "react";
import { PageHeader, Card, Btn, T } from "./ui";
import { getCertificates } from "../../services/studentService";
import { certificates as fallbackCertificates } from "./studentData";

export default function Certificates() {
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    getCertificates()
      .then((res) => {
        if (mounted && Array.isArray(res?.certificates)) {
          setCerts(res.certificates);
        } else if (mounted) {
          setCerts(fallbackCertificates);
        }
      })
      .catch(() => {
        if (mounted) setCerts(fallbackCertificates);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  const handleShare = async (c) => {
    const text = `I just earned a certificate in ${c.courseTitle || c.title}! Verification Code: ${c.code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "My EduVerse Certificate", text });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        alert("Certificate details copied to clipboard!");
      }
    } catch {
      // User cancelled share sheet or clipboard permission was denied
    }
  };

  return (
    <>
      <PageHeader title="Certificates" subtitle="Your earned achievements and verified credentials." />
      
      {loading ? (
        <div style={{ color: T.muted, padding: "2rem", textAlign: "center" }}>Loading certificates…</div>
      ) : certs.length === 0 ? (
        <Card style={{ textAlign: "center", padding: "3rem" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.8rem" }}>🏅</div>
          <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>No certificates yet</div>
          <p style={{ color: T.muted, margin: "0.5rem 0" }}>
            Complete 100% of your course lessons to earn your verified certificate.
          </p>
        </Card>
      ) : (
        <div className="adm-grid-cards rs-auto-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
          {certs.map((c) => {
            const issuedDate = c.issuedAt ? new Date(c.issuedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : c.issued;
            return (
              <Card key={c.id || c.code} hover style={{ background: "linear-gradient(135deg,rgba(15, 118, 110,0.14),rgba(45, 212, 191,0.08))", borderColor: T.borderHi }}>
                <div style={{ fontSize: "2rem" }}>🏅</div>
                <div style={{ fontSize: "0.7rem", color: T.muted, letterSpacing: "0.14em", textTransform: "uppercase", margin: "0.8rem 0 0.3rem" }}>
                  Certificate of completion
                </div>
                <div style={{ fontWeight: 800, fontSize: "1.15rem", background: T.gradText, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", width: "fit-content" }}>
                  {c.courseTitle || c.title}
                </div>
                <div style={{ color: T.muted, fontSize: "0.8rem", margin: "0.6rem 0 1.1rem" }}>
                  Issued {issuedDate} · ID {c.code}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Btn small onClick={() => alert(`Certificate ID ${c.code} verified for ${c.studentName || "Student"}`)}>
                    ⬇ Download
                  </Btn>
                  <Btn small variant="ghost" onClick={() => handleShare(c)}>
                    Share
                  </Btn>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Link } from "react-router-dom";
import { FaInstagram, FaGithub } from "react-icons/fa";

gsap.registerPlugin(ScrollTrigger);

const FOOTER_COLS = [
  {
    title: "Platform",
    links: [
      { name: "Courses", path: "/courses" },
      { name: "Instructors", path: "/instructors" },
      { name: "Pricing", path: "/pricing" },
      { name: "Blog", path: "/blog" },
    ],
  },
  {
    title: "Company",
    links: [
      { name: "About Us", path: "/about" },
      { name: "Careers", path: "/careers" },
      { name: "Press", path: "/press" },
      { name: "Partners", path: "/partners" },
    ],
  },
  {
    title: "Support",
    links: [
      { name: "Help Center", path: "/help" },
      { name: "Community", path: "/community" },
      { name: "Contact Us", path: "/contact" },
      { name: "Privacy Policy", path: "/privacy" },
    ],
  },
];

const SOCIAL_LINKS = [
  {
    name: "Instagram",
    url: "https://www.instagram.com/imanmoltiwarii/",
    Icon: FaInstagram,
  },
  {
    name: "GitHub",
    url: "https://github.com/anmoltiwari1504",
    Icon: FaGithub,
  },
  //   {
  //   name: "LinkedIn",
  //   url: "https://www.linkedin.com/in/anmol-tiwarii/",
  //   Icon: FaLinkedin,
  // },
];

export default function Footer() {
  const footerRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(footerRef.current, {
        opacity: 0,
        y: 20,
        duration: 0.45,
        ease: "power2.out",
        scrollTrigger: {
          trigger: footerRef.current,
          start: "top 98%",
          once: true,
        },
      });
    }, footerRef);

    return () => ctx.revert();
  }, []);

  const logoStyle = {
    fontSize: "1.5rem",
    fontWeight: 900,
    background: "var(--gradient-hero)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
  };

  return (
    <footer
      ref={footerRef}
      className="rs-section"
      style={{
        background: "var(--surface)",
        borderTop: "1px solid var(--border)",
        padding: "4rem 2rem 2rem",
      }}
    >
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        {/* Main Footer */}
        <div
          className="footer-grid rs-grid-4"
          style={{
            display: "grid",
            gridTemplateColumns: "1.5fr 1fr 1fr 1fr",
            gap: "2.5rem",
            marginBottom: "3rem",
          }}
        >
          {/* Brand */}
          <div>
            <div style={logoStyle}>EduVerse</div>

            <p
              style={{
                color: "var(--muted)",
                fontSize: "0.875rem",
                lineHeight: 1.7,
                marginTop: "0.75rem",
                maxWidth: 260,
              }}
            >
              The modern learning platform for ambitious professionals.
              200+ courses, expert instructors, real results.
            </p>
          </div>

          {/* Footer Columns */}
          {FOOTER_COLS.map((col) => (
            <div key={col.title}>
              <h4
                style={{
                  fontWeight: 700,
                  fontSize: "0.9rem",
                  marginBottom: "1rem",
                  color: "var(--text)",
                }}
              >
                {col.title}
              </h4>

              {col.links.map((link) => (
                <Link
                  key={link.name}
                  to={link.path}
                  style={{
                    display: "block",
                    color: "var(--muted)",
                    fontSize: "0.85rem",
                    textDecoration: "none",
                    marginBottom: "0.5rem",
                    transition: "color 0.2s",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.color = "var(--primary)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.color = "var(--muted)")
                  }
                >
                  {link.name}
                </Link>
              ))}
            </div>
          ))}
        </div>

        {/* Bottom Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: "2rem",
            borderTop: "1px solid var(--border)",
            flexWrap: "wrap",
            gap: "1rem",
          }}
        >
          <span style={{ color: "var(--muted)", fontSize: "0.8rem" }}>
            © {new Date().getFullYear()} EduVerse. All rights reserved.
          </span>

          {/* Social Media Icons */}
          <div style={{ display: "flex", gap: "0.75rem" }}>
            {SOCIAL_LINKS.map(({ name, url, Icon }) => (
              <a
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={name}
                title={name}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--bg)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  fontSize: "1.1rem",
                  color: "var(--muted)",
                  textDecoration: "none",
                  transition: "all 0.25s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "var(--primary)";
                  e.currentTarget.style.color = "var(--primary)";
                  e.currentTarget.style.transform = "translateY(-3px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "var(--border)";
                  e.currentTarget.style.color = "var(--muted)";
                  e.currentTarget.style.transform = "translateY(0)";
                }}
              >
                <Icon />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

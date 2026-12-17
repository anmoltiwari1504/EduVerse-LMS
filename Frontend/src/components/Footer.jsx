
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
    background: "linear-gradient(135deg,#818cf8,#c084fc)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
  };

  return (
    <footer
      ref={footerRef}
      className="rs-section"
      style={{
        background: "#12121f",
        borderTop: "1px solid rgba(255,255,255,0.07)",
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
                color: "#8b87a8",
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
                  fontWeight: 600,
                  fontSize: "0.9rem",
                  marginBottom: "1rem",
                  color: "#f1f0ff",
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
                    color: "#8b87a8",
                    fontSize: "0.85rem",
                    textDecoration: "none",
                    marginBottom: "0.5rem",
                    transition: "color 0.2s",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.color = "#f1f0ff")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.color = "#8b87a8")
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
            borderTop: "1px solid rgba(255,255,255,0.07)",
            flexWrap: "wrap",
            gap: "1rem",
          }}
        >
          <span style={{ color: "#8b87a8", fontSize: "0.8rem" }}>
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
                  border: "1px solid rgba(255,255,255,0.07)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  fontSize: "1.1rem",
                  color: "#8b87a8",
                  textDecoration: "none",
                  transition: "all 0.25s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor =
                    "rgba(129,140,248,0.5)";
                  e.currentTarget.style.color = "#c084fc";
                  e.currentTarget.style.transform = "translateY(-3px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor =
                    "rgba(255,255,255,0.07)";
                  e.currentTarget.style.color = "#8b87a8";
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

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { previewInstructorCourse } from "../../services/instructorService";
import { Card, Button, Badge, Empty, Message } from "./ui";
import { C, money, errorText } from "./theme";
import { fileUrl } from "../../utils/session";
import InstructorCard from "../../components/InstructorCard";

// How students will see the course page, including unpublished drafts. Only the owner can open this.
export default function InstructorPreview() {
  const { courseId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState("");

  useEffect(() => {
    let alive = true;
    previewInstructorCourse(courseId)
      .then((r) => { if (alive) setData(r); })
      .catch((err) => { if (alive) setError(errorText(err, "Could not load the preview")); });
    return () => { alive = false; };
  }, [courseId]);

  if (error) return <Message text={error} />;
  if (!data) return <p style={{ color: C.muted }}>Loading preview…</p>;
  const { course, instructor, sections, isDraft } = data;
  const total = sections.reduce((n, s) => n + s.lectures.length, 0);

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <Link to={`/instructor/courses/${courseId}/lectures`} style={{ color: C.muted, fontSize: "0.82rem", textDecoration: "none" }}>← Back to lectures</Link>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Badge tone={isDraft ? "draft" : "live"}>{isDraft ? "Draft: only you can see this" : "Published"}</Badge>
          <Link to={`/instructor/courses/${courseId}/edit`} style={{ textDecoration: "none" }}><Button variant="ghost">Edit details</Button></Link>
        </div>
      </div>

      <Card style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))", gap: "1.25rem", alignItems: "start" }}>
        <div>
          <div style={{ aspectRatio: "16/9", borderRadius: 12, overflow: "hidden", background: "linear-gradient(135deg,#1a1a2e,#12121f)", marginBottom: 12 }}>
            {course.thumbnail && <img src={fileUrl(course.thumbnail)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
          </div>
          <h1 style={{ fontSize: "1.6rem", fontWeight: 800 }}>{course.title}</h1>
          <p style={{ color: "#c4c1da", lineHeight: 1.7, marginTop: 8, whiteSpace: "pre-wrap" }}>{course.description}</p>
        </div>
        <div style={{ display: "grid", gap: 8, fontSize: "0.9rem" }}>
          <div>Price: <strong style={{ color: "#a5b4fc" }}>{course.price ? money(course.price) : "Free"}</strong></div>
          <div>Level: {course.level}</div>
          <div>Category: {course.category}</div>
          <div>Lectures: {total}</div>
          {course.duration && <div>Duration: {course.duration}</div>}
          <div>Students: {course.students}</div>
        </div>
      </Card>

      <InstructorCard instructor={instructor} />

      <Card>
        <div style={{ fontWeight: 700, marginBottom: 12 }}>Course outline</div>
        {total === 0 ? <Empty>No lectures yet.</Empty> : sections.map((s) => (
          <div key={s.title} style={{ marginBottom: 14 }}>
            <div style={{ fontWeight: 600, fontSize: "0.9rem", marginBottom: 6 }}>{s.title}</div>
            {s.lectures.map((l) => (
              <div key={l.id} style={{ borderTop: `1px solid ${C.border}`, padding: "0.6rem 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", minWidth: 0 }}>
                    <span style={{ fontSize: "0.88rem" }}>{l.title}</span>
                    {l.isFreePreview && <Badge tone="free">Free preview</Badge>}
                    {!l.hasVideo && <Badge tone="draft">No video</Badge>}
                  </div>
                  {l.hasVideo && <Button variant="ghost" onClick={() => setPlaying(playing === l.id ? "" : l.id)}>{playing === l.id ? "Close" : "Play"}</Button>}
                </div>
                {playing === l.id && (
                  <video key={l.id} controls preload="metadata" src={fileUrl(l.videoUrl)} style={{ width: "100%", borderRadius: 10, marginTop: 10, background: "#000" }} />
                )}
              </div>
            ))}
          </div>
        ))}
      </Card>
    </div>
  );
}

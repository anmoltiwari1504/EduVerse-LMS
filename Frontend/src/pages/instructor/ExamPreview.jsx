import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Card, Badge, Message } from "./ui";
import { C, errorText } from "./theme";
import { previewExam } from "../../services/examService";

// Instructor preview: shows the questions with the answer key. Students never see this view.
export default function ExamPreview() {
  const { examId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    previewExam(examId).then((r) => { if (alive) setData(r.preview); }).catch((err) => alive && setError(errorText(err, "Could not build the preview")));
    return () => { alive = false; };
  }, [examId]);

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <Link to={`/instructor/exams/${examId}/edit`} style={{ color: C.muted, fontSize: "0.85rem", textDecoration: "none" }}>← Back to editing</Link>
      <Message type="error" text={error} />
      {!data && !error && <p style={{ color: C.muted }}>Building preview…</p>}
      {data && (
        <>
          <div>
            <Badge tone={data.status === "published" ? "live" : "draft"}>{data.status}</Badge>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 800, marginTop: 8 }}>{data.title}</h1>
            <p style={{ color: C.muted, fontSize: "0.9rem", marginTop: 4 }}>{data.durationMinutes} minutes · {data.totalMarks} marks · pass at {data.passingMarks}
              {data.negativeMarking.enabled ? ` · −${data.negativeMarking.penalty} per wrong answer` : ""}</p>
            {data.note && <p style={{ color: C.amber || "#fbbf24", fontSize: "0.85rem", marginTop: 6 }}>{data.note}</p>}
            {data.instructions && <p style={{ whiteSpace: "pre-wrap", marginTop: 10, lineHeight: 1.6 }}>{data.instructions}</p>}
          </div>
          {data.questions.map((q, i) => (
            <Card key={`${q.id}-${i}`}>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>{i + 1}. {q.prompt}</div>
              {q.description && <p style={{ color: C.muted, fontSize: "0.88rem", marginBottom: 8, whiteSpace: "pre-wrap" }}>{q.description}</p>}
              <div style={{ display: "grid", gap: 6 }}>
                {q.options.map((o) => (
                  <div key={o.id} style={{ padding: "0.5rem 0.7rem", borderRadius: 8, border: `1px solid ${o.isCorrect ? "#34d399" : C.border}`, background: o.isCorrect ? "rgba(52,211,153,0.08)" : "transparent", fontSize: "0.9rem" }}>
                    {o.isCorrect ? "✓ " : ""}{o.text}
                  </div>
                ))}
              </div>
              <div style={{ color: C.muted, fontSize: "0.8rem", marginTop: 8 }}>{q.type === "multiple" ? "Multiple answers" : "Single answer"} · {q.marks} mark{q.marks === 1 ? "" : "s"}</div>
              {q.explanation && <p style={{ color: C.muted, fontSize: "0.85rem", marginTop: 6 }}>Explanation: {q.explanation}</p>}
            </Card>
          ))}
        </>
      )}
    </div>
  );
}

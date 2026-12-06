import { useState } from "react";
import { submitReview } from "@/lib/server-fns-learning";

const ACTIONS = [
  { key: "APPROVE", label: "Approve" },
  { key: "REJECT", label: "Reject" },
  { key: "REQUEST_MORE_INFORMATION", label: "Request info" },
  { key: "ESCALATE", label: "Escalate" },
];

export default function ReviewPanel({ decisionId, onSaved }) {
  const [action, setAction] = useState("APPROVE");
  const [comments, setComments] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const submit = async () => {
    setBusy(true);
    try {
      const res = await submitReview({
        data: { decision_id: decisionId, action, comments, reason: "Reviewer confirmation of routed decision" },
      });
      setDone(res);
      onSaved?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {ACTIONS.map((a) => (
          <button
            key={a.key}
            onClick={() => setAction(a.key)}
            className={`rounded-md border px-2 py-1 text-[10px] transition-colors ${
              action === a.key
                ? "border-primary/50 bg-primary/10 text-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {a.label}
          </button>
        ))}
      </div>
      <textarea
        value={comments}
        onChange={(e) => setComments(e.target.value)}
        rows={2}
        placeholder="Reviewer notes (kept alongside the original AI decision)"
        className="mt-2 w-full rounded-md border border-border bg-background px-2 py-1.5 text-[11px]"
      />
      <button
        onClick={submit}
        disabled={busy}
        className="mt-2 rounded-md bg-primary px-2.5 py-1.5 text-[11px] font-medium text-primary-foreground disabled:opacity-50"
      >
        {busy ? "Recording…" : "Record review"}
      </button>
      {done && (
        <div className="mt-2 text-[11px] text-muted-foreground">
          Recorded. AI decision <span className="tc-mono">{done.original_decision}</span> kept; reviewer decision{" "}
          <span className="tc-mono text-foreground">{done.revised_decision}</span>.
        </div>
      )}
    </div>
  );
}
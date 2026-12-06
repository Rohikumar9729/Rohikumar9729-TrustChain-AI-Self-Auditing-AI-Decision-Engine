import { useState } from "react";
import { recordOutcome } from "@/lib/server-fns-learning";
import { useRecords } from "@/hooks/useRecords";

const RESULTS = [
  { key: "favorable", label: "Favorable", tone: "hover:border-emerald-500/40" },
  { key: "adverse", label: "Adverse", tone: "hover:border-rose-500/40" },
  { key: "inconclusive", label: "Inconclusive", tone: "hover:border-sky-500/40" },
];

export default function OutcomePanel({ decisionId, onSaved }) {
  const { items, reload } = useRecords("Outcome", { decision_id: decisionId }, { sort: "-created_date", limit: 50 });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const record = async (actual_result) => {
    setBusy(true);
    try {
      await recordOutcome({
        data: {
          decision_id: decisionId,
          actual_result,
          note,
          classification: actual_result === "adverse" ? "realised loss" : "as predicted",
        },
      });
      setNote("");
      reload();
      onSaved?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {RESULTS.map((r) => (
          <button
            key={r.key}
            disabled={busy}
            onClick={() => record(r.key)}
            className={`rounded-lg border border-border bg-background/60 px-2.5 py-1.5 text-[11px] text-foreground/80 transition-colors ${r.tone} disabled:opacity-50`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="What actually happened? (optional, kept with the outcome)"
        className="mt-2 w-full rounded-md border border-border bg-background px-2 py-1.5 text-[11px]"
      />

      <div className="mt-3 space-y-1.5">
        {items.length === 0 ? (
          <div className="text-[11px] text-muted-foreground">No outcome recorded yet.</div>
        ) : (
          items.map((o) => (
            <div key={o.id} className="flex items-start justify-between gap-2 border-t border-border pt-1.5 text-[11px]">
              <div>
                <span
                  className={
                    o.actual_result === "favorable"
                      ? "text-good"
                      : o.actual_result === "adverse"
                        ? "text-bad"
                        : "text-info"
                  }
                >
                  {o.actual_result}
                </span>
                {o.note ? <span className="ml-2 text-muted-foreground">{o.note}</span> : null}
              </div>
              <span className="shrink-0 tc-mono text-[10px] text-muted-foreground">
                {new Date(o.created_date).toLocaleDateString("en-GB")}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
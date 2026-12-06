import { useState } from "react";
import { attributeDecisionErrors } from "@/lib/server-fns-learning";

const SEVERITY = {
  high: "text-bad",
  medium: "text-warn",
  low: "text-muted-foreground",
};

export default function AttributionPanel({ decisionId, hasOutcome }) {
  const [findings, setFindings] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await attributeDecisionErrors({ data: { decision_id: decisionId } });
      if (res.error) setError(res.error);
      else setFindings(res.findings);
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          onClick={run}
          disabled={busy || !hasOutcome}
          className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] text-foreground/80 transition-colors hover:bg-accent disabled:opacity-40"
        >
          {busy ? "Attributing…" : "Attribute errors"}
        </button>
        {!hasOutcome && <span className="text-[10px] text-muted-foreground">Record an outcome first</span>}
      </div>
      {error && <div className="mt-2 text-[11px] text-bad">{error}</div>}

      {findings && (
        <div className="mt-3 space-y-2">
          {findings.length === 0 && (
            <div className="text-[11px] text-good">Prediction matched the outcome. No error to attribute.</div>
          )}
          {findings.map((f, i) => (
            <div key={i} className="rounded-lg border border-border bg-background/40 px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="tc-mono text-[10px] text-foreground/85">{f.category}</span>
                <span className={`text-[10px] ${SEVERITY[f.severity] || ""}`}>
                  {f.severity} · {Math.round((f.attribution_confidence || 0) * 100)}% confidence
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-foreground/80">{f.hypothesis}</p>
              <div className="mt-1 text-[10px] text-muted-foreground">
                stage: {f.stage} · {f.verified ? "verified" : "suspected"}
              </div>
              <div className="mt-1 text-[10px] text-info">{f.recommended_action}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
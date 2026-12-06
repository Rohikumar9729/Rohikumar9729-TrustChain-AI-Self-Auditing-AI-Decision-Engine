const SEVERITY = {
  CRITICAL: "tc-bad",
  HIGH: "bg-orange-500/12 text-orange-300 ring-orange-500/30",
  MEDIUM: "tc-warn",
  LOW: "tc-info",
};

export default function ConflictPanel({ conflicts = [], compact = false }) {
  if (!conflicts.length) {
    return <div className="text-[12px] text-muted-foreground">No contradictions detected in this case.</div>;
  }

  return (
    <div className="space-y-2">
      {conflicts.map((c, i) => (
        <div key={c.conflict_id || i} className="rounded-lg border border-border bg-background/40 px-3 py-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset ${SEVERITY[c.severity] || SEVERITY.LOW}`}>
                  {c.severity}
                </span>
                <span className="tc-mono text-[10px] text-muted-foreground">
                  {c.category.replace(/_/g, " ")}
                </span>
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-foreground/85">{c.explanation}</p>
            </div>
            <span
              className={`shrink-0 text-[10px] ${
                c.resolution_status === "open" ? "text-bad" : "text-good"
              }`}
            >
              {c.resolution_status === "open" ? "open" : "resolved"}
            </span>
          </div>
          {!compact && (
            <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border/60 pt-2">
              {(c.claim_ids || []).map((id) => (
                <span key={id} className="tc-mono rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  {id}
                </span>
              ))}
              {(c.source_ids || []).map((id) => (
                <span key={id} className="tc-mono rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  {id}
                </span>
              ))}
              <span className="tc-mono text-[10px] text-muted-foreground/70">{c.detection_method}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
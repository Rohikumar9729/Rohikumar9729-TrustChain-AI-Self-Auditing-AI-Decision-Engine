const TONE = {
  PASS: "tc-good",
  FAIL: "tc-bad",
  REVIEW_REQUIRED: "tc-warn",
  NOT_EVALUABLE: "tc-info",
  NOT_APPLICABLE: "bg-muted text-muted-foreground ring-border",
};

export default function PolicyPanel({ evaluations = [], dense = false }) {
  if (!evaluations.length) {
    return <div className="text-[12px] text-muted-foreground">No policies applied to this domain.</div>;
  }

  return (
    <div className="space-y-2">
      {evaluations.map((p) => (
        <div key={p.policy_key} className="rounded-lg border border-border bg-background/40">
          <div className="flex items-start justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] text-foreground/90">{p.name}</span>
                <span className="tc-mono text-[10px] text-muted-foreground">
                  {p.policy_key}@{p.policy_version}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                {p.enforcement}
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset ${TONE[p.result] || TONE.NOT_APPLICABLE}`}
            >
              {p.result}
            </span>
          </div>
          {!dense && (
            <div className="space-y-1 border-t border-border/60 px-3 py-2">
              {(p.conditions_checked || []).map((c, i) => (
                <div key={i} className="flex items-start justify-between gap-3 text-[11px]">
                  <span className="text-muted-foreground">{c.label}</span>
                  <span
                    className={`tc-mono ${
                      c.pass === null ? "text-muted-foreground" : c.pass ? "text-good" : "text-bad"
                    }`}
                  >
                    {c.pass === null ? "no evidence" : `${c.actual} ${c.pass ? "✓" : "✕"}`}
                  </span>
                </div>
              ))}
              {p.failure_reason && <div className="pt-0.5 text-[11px] text-bad">{p.failure_reason}</div>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
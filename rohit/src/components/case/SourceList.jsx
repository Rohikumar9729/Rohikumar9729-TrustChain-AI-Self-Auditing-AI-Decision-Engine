const VERIFICATION = {
  verified: "tc-good",
  partially_verified: "tc-warn",
  unverified: "bg-muted text-muted-foreground ring-border",
  suspicious: "tc-bad",
};

export default function SourceList({ sources = [] }) {
  if (!sources.length) {
    return <div className="text-[12px] text-muted-foreground">No sources registered yet.</div>;
  }

  return (
    <div className="space-y-2">
      {sources.map((s) => (
        <div key={s.id} className="rounded-lg border border-border bg-background/40 px-3 py-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="tc-mono text-[10px] text-muted-foreground">{s.source_id}</span>
                <span className="truncate text-[12px] text-foreground/90">{s.filename}</span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                <span>{String(s.category).replace(/_/g, " ")}</span>
                <span className="tc-mono">{(s.content_hash || "").slice(0, 12)}…</span>
                <span>v{s.version || 1}</span>
                <span>rel {(Number(s.reliability) || 0).toFixed(2)}</span>
                <span>{s.extraction_status}</span>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset ${
                VERIFICATION[s.verification_status] || VERIFICATION.unverified
              }`}
            >
              {String(s.verification_status || "unverified").replace(/_/g, " ")}
            </span>
          </div>
          {(s.metadata?.anomalies || []).length > 0 && (
            <div className="mt-1.5 rounded-sm bg-warn-soft px-2 py-1 text-[10px] text-warn">
              Integrity: {s.metadata.anomalies.join("; ")}
            </div>
          )}
          {(s.metadata?.duplicate_of || []).length > 0 && (
            <div className="mt-1.5 text-[10px] text-bad">
              Duplicate of {s.metadata.duplicate_of.join(", ")} — counted once as corroboration.
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
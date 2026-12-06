const STAGES = [
  "Ingest",
  "Extract",
  "Normalize",
  "Provenance",
  "Validate",
  "Graph",
  "Conflicts",
  "Gaps",
  "Trust score",
  "Policy",
  "Decision",
  "Audit",
  "Outcome",
  "Attribution",
  "Calibration",
];

export default function PipelineRail() {
  return (
    <div className="rounded-sm border border-border bg-card px-4 py-4 sm:px-5">
      <div className="flex items-baseline justify-between">
        <div className="tc-label">Pipeline</div>
        <span className="tc-mono text-[11px] text-muted-foreground">15 stages · v1.4.0</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        {STAGES.map((s, i) => (
          <span key={s} className="inline-flex items-baseline gap-1.5 text-[11.5px] text-foreground/70">
            <span className="tc-mono text-[9px] text-muted-foreground/70">{String(i + 1).padStart(2, "0")}</span>
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}
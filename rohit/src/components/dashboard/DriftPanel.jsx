const ALERTS = [
  { signal: "Confidence distribution", metric: "PSI", value: "0.081", level: "stable" },
  { signal: "Source reliability (invoice)", metric: "PSI", value: "0.214", level: "watch" },
  { signal: "Outcome rate drift", metric: "KS p", value: "0.031", level: "alert" },
];

const TONE = {
  stable: "tc-good",
  watch: "tc-warn",
  alert: "tc-bad",
};

export default function DriftPanel() {
  return (
    <div className="rounded-sm border border-border bg-card p-4 sm:p-5">
      <div className="tc-label">Drift signals</div>
      <div className="mt-3 divide-y divide-border">
        {ALERTS.map((a) => (
          <div key={a.signal} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-[12px] text-foreground/90">{a.signal}</div>
              <div className="tc-mono text-[10px] text-muted-foreground">
                {a.metric} = {a.value}
              </div>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-[10px] ${TONE[a.level]}`}>{a.level}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
        Drift opens an investigation. It never rewrites a policy or a threshold on its own.
      </p>
    </div>
  );
}
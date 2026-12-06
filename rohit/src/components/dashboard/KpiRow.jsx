const SAMPLE = [
  { label: "Decisions audited", value: "1,284", delta: "+38 today", tone: "text-foreground" },
  { label: "Auto-approve rate", value: "61.4%", delta: "policy-gated", tone: "text-good" },
  { label: "Expected calibration error", value: "0.041", delta: "v3 isotonic", tone: "text-info" },
  { label: "Open critical conflicts", value: "7", delta: "3 escalated", tone: "text-warn" },
];

export default function KpiRow({ kpis }) {
  const data = kpis || SAMPLE;
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-border bg-border lg:grid-cols-4">
      {data.map((k) => (
        <div key={k.label} className="bg-card px-4 py-5 sm:px-5">
          <div className="tc-label">{k.label}</div>
          <div className={`tc-display mt-2 text-[26px] leading-none sm:text-[30px] ${k.tone}`}>{k.value}</div>
          <div className="mt-2 text-[11px] text-muted-foreground">{k.delta}</div>
        </div>
      ))}
    </div>
  );
}
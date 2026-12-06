import { Link } from "@tanstack/react-router";
import DecisionBadge from "@/components/DecisionBadge";

const SAMPLE = [
  { id: "DEC-8841", case: "CLM-2041", decision: "APPROVE", confidence: 91, reasons: "EVIDENCE_SUFFICIENT" },
  { id: "DEC-8840", case: "CLM-2039", decision: "MANUAL_REVIEW", confidence: 63, reasons: "CRITICAL_CONFLICT" },
  { id: "DEC-8839", case: "CLM-2038", decision: "INSUFFICIENT_INFORMATION", confidence: 41, reasons: "MISSING_MANDATORY_DOCUMENT" },
  { id: "DEC-8838", case: "CLM-2036", decision: "REJECT", confidence: 12, reasons: "POLICY_VIOLATION" },
  { id: "DEC-8837", case: "CLM-2035", decision: "APPROVE", confidence: 84, reasons: "EVIDENCE_SUFFICIENT" },
];

function tone(c) {
  if (c >= 80) return "text-good";
  if (c >= 60) return "text-warn";
  return "text-bad";
}

export default function RecentDecisions({ rows }) {
  const data = rows && rows.length ? rows : SAMPLE;

  return (
    <div className="rounded-sm border border-border bg-card">
      <div className="flex items-baseline justify-between border-b border-border px-4 py-3 sm:px-5">
        <div className="tc-label">Latest decisions</div>
        <span className="text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
          {rows && rows.length ? "live" : "sample"}
        </span>
      </div>
      <div className="divide-y divide-border">
        {data.map((r) => {
          const body = (
            <>
              <span className="tc-mono text-[11px] text-muted-foreground">{r.id}</span>
              <span className="tc-mono hidden text-[11px] text-foreground/80 sm:block">{r.case}</span>
              <div className="flex flex-col gap-1">
                <DecisionBadge decision={r.decision} />
                <span className="tc-mono text-[10px] text-muted-foreground">{r.reasons}</span>
              </div>
              <div className="hidden w-24 sm:block">
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-foreground/70" style={{ width: `${r.confidence}%` }} />
                </div>
              </div>
              <span className={`tc-mono text-right text-[12px] ${tone(r.confidence)}`}>{r.confidence}</span>
            </>
          );

          const cls =
            "grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/50 sm:grid-cols-[110px_90px_1fr_auto_auto] sm:px-5";

          return r.recordId ? (
            <Link key={r.recordId} to="/decisions/$decisionId" params={{ decisionId: r.recordId }} className={cls}>
              {body}
            </Link>
          ) : (
            <div key={r.id} className={cls}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}
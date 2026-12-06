import { ArrowDownRight, ArrowUpRight, MinusCircle } from "lucide-react";

const VERIFICATION = {
  verified: "text-good",
  partially_verified: "text-warn",
  unverified: "text-muted-foreground",
  suspicious: "text-bad",
};

function Row({ claim, tone }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-start gap-2 border-b border-border/60 px-3 py-2 last:border-0 sm:grid-cols-[1.1fr_1.4fr_auto_auto]">
      <div className="min-w-0">
        <div className="tc-mono text-[11px] text-foreground/85">{claim.attribute}</div>
        <div className="tc-mono text-[10px] text-muted-foreground">{claim.claim_id}</div>
      </div>
      <div className={`min-w-0 truncate text-[12px] ${tone || "text-foreground/90"}`}>{String(claim.value)}</div>
      <div className="hidden sm:block">
        <div className="tc-mono text-[10px] text-muted-foreground">{claim.source_id}</div>
        <div className={`text-[10px] ${VERIFICATION[claim.verification] || "text-muted-foreground"}`}>
          {String(claim.verification || "unverified").replace(/_/g, " ")}
        </div>
      </div>
      <div className="text-right">
        <div className="tc-mono text-[11px]">{Math.round((claim.extraction_confidence || 0) * 100)}%</div>
        <div className="text-[9px] uppercase tracking-wider text-muted-foreground">read</div>
      </div>
    </div>
  );
}

export default function EvidencePanel({ evidence }) {
  if (!evidence) return null;
  const { supporting = [], contradicting = [], excluded = [] } = evidence;

  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1.5 flex items-center gap-1.5">
          <ArrowUpRight className="h-3.5 w-3.7 text-good" />
          <span className="tc-label">Supporting evidence</span>
          <span className="tc-mono text-[10px] text-muted-foreground">({supporting.length})</span>
        </div>
        <div className="overflow-hidden rounded-lg border border-border bg-background/40">
          {supporting.length ? (
            supporting.map((c) => <Row key={c.claim_id} claim={c} />)
          ) : (
            <div className="px-3 py-4 text-[11px] text-muted-foreground">No supporting claims.</div>
          )}
        </div>
      </div>

      {contradicting.length > 0 && (
        <div>
          <div className="mb-1.5 flex items-center gap-1.5">
            <ArrowDownRight className="h-3.5 w-3.5 text-bad" />
            <span className="tc-label">Contradicting evidence</span>
            <span className="tc-mono text-[10px] text-muted-foreground">({contradicting.length})</span>
          </div>
          <div className="overflow-hidden rounded-sm border border-bad-line bg-bad-soft">
            {contradicting.map((c) => (
              <Row key={c.claim_id} claim={c} tone="text-bad" />
            ))}
          </div>
        </div>
      )}

      {excluded.length > 0 && (
        <div>
          <div className="mb-1.5 flex items-center gap-1.5">
            <MinusCircle className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="tc-label">Excluded</span>
          </div>
          <div className="space-y-1">
            {excluded.map((e) => (
              <div key={e.claim_id} className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="tc-mono">{e.claim_id}</span>
                <span>{e.reason}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
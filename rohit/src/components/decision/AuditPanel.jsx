import { useState } from "react";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { useRecords } from "@/hooks/useRecords";
import { verifyAuditTrail } from "@/lib/server-fns-learning";

export default function AuditPanel({ decisionId }) {
  const { items, loading } = useRecords("AuditEvent", { decision_id: decisionId }, { sort: "seq", limit: 100 });
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState(false);

  const verify = async () => {
    setBusy(true);
    try {
      setCheck(await verifyAuditTrail({ data: { decision_id: decisionId } }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={verify}
          disabled={busy || !items.length}
          className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] text-foreground/80 transition-colors hover:bg-accent disabled:opacity-40"
        >
          {busy ? "Verifying…" : "Verify chain"}
        </button>
        {check && (
          <span
            className={`flex items-center gap-1 text-[11px] ${check.valid ? "text-good" : "text-bad"}`}
          >
            {check.valid ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
            {check.valid ? `intact · ${check.count} events` : `${check.breaks.length} break(s)`}
          </span>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        {loading ? (
          <div className="text-[11px] text-muted-foreground">Loading events…</div>
        ) : (
          items.map((e) => (
            <div key={e.id} className="rounded border border-border bg-background/40 px-2 py-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="tc-mono text-[10px] text-foreground/85">
                  #{e.seq} {e.event_type}
                </span>
                <span className="tc-mono text-[9px] text-muted-foreground">{(e.hash || "").slice(0, 10)}…</span>
              </div>
              <div className="mt-0.5 tc-mono text-[9px] text-muted-foreground">
                prev {(e.prev_hash || "").slice(0, 10)}…
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
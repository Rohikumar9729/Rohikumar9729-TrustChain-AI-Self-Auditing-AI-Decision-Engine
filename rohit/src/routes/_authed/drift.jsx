import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import PageHeader from "@/components/PageHeader";
import { IMAGES } from "@/lib/imagery";
import Panel from "@/components/Panel";
import { Loading } from "@/components/DataState";
import { useRecords } from "@/hooks/useRecords";
import { computeDrift } from "@/lib/server-fns-learning";

export const Route = createFileRoute("/_authed/drift")({
  head: () => ({ meta: [{ title: "Drift monitor — TrustChain AI" }] }),
  component: DriftPage,
});

const TONE = {
  stable: "tc-good",
  watch: "tc-warn",
  alert: "tc-bad",
};

function DriftPage() {
  const { items, loading, reload } = useRecords("DriftEvent", {}, { sort: "-created_date", limit: 50 });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const run = async () => {
    setBusy(true);
    try {
      const res = await computeDrift();
      setNote(res.insufficient ? res.message : "Drift check completed.");
      reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Monitoring"
        title="Drift monitor"
        description="Distribution shifts open an investigation. They never rewrite a policy, a threshold or a calibration model on their own."
        image={IMAGES.structure}
        imageAlt="A quiet stairwell in warm daylight"
        actions={
          <button
            onClick={run}
            disabled={busy}
            className="rounded-lg bg-primary px-3 py-2 text-[12px] font-medium text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Checking…" : "Run drift check"}
          </button>
        }
      />
      <div className="px-5 py-6 sm:px-8">
        {note && (
          <div className="mb-4 rounded-lg border border-border bg-card px-3 py-2 text-[11px] text-muted-foreground">
            {note}
          </div>
        )}
        <Panel dense title="Signals" hint={`${items.length} signal(s)`}>
          {loading ? (
            <Loading label="Loading drift signals" />
          ) : items.length === 0 ? (
            <div className="px-4 py-6 text-[12px] text-muted-foreground">
              No drift signals yet. Run a check once at least ten decisions exist.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {items.map((d) => (
                <div key={d.id} className="grid grid-cols-[1fr_auto] items-start gap-3 px-4 py-3 sm:grid-cols-[1.4fr_auto_auto_1fr] sm:px-5">
                  <div className="min-w-0">
                    <div className="text-[12.5px] text-foreground/90">{d.signal}</div>
                    <div className="tc-mono text-[10px] text-muted-foreground">{d.window_label}</div>
                  </div>
                  <span className="tc-mono text-[11px] text-muted-foreground">{d.metric}</span>
                  <span className="tc-mono text-right text-[12px] text-foreground/85">{d.value}</span>
                  <div className="flex items-start justify-between gap-2 sm:justify-end">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset ${TONE[d.level] || TONE.stable}`}>
                      {d.level}
                    </span>
                  </div>
                  {d.note && <div className="col-span-2 text-[10px] text-muted-foreground sm:col-span-4">{d.note}</div>}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
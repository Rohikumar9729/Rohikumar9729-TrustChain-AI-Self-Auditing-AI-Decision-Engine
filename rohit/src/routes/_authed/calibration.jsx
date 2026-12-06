import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import { Loading } from "@/components/DataState";
import { useRecords } from "@/hooks/useRecords";
import { rollbackCalibration, trainCalibration } from "@/lib/server-fns-learning";
import { IMAGES } from "@/lib/imagery";

export const Route = createFileRoute("/_authed/calibration")({
  head: () => ({ meta: [{ title: "Calibration — TrustChain AI" }] }),
  component: CalibrationPage,
});

const METRICS = [
  ["brier", "Brier score"],
  ["log_loss", "Log loss"],
  ["ece", "Expected calibration error"],
  ["accuracy", "Accuracy"],
  ["precision", "Precision"],
  ["recall", "Recall"],
  ["f1", "F1"],
];

function CalibrationPage() {
  const { items, loading, reload } = useRecords("CalibrationModel", {}, { sort: "-created_date", limit: 50 });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const train = async () => {
    setBusy(true);
    try {
      setResult(await trainCalibration({ data: { method: "auto" } }));
      reload();
    } finally {
      setBusy(false);
    }
  };

  const rollback = async (id) => {
    setBusy(true);
    try {
      await rollbackCalibration({ data: { model_id: id } });
      reload();
    } finally {
      setBusy(false);
    }
  };

  const active = items.find((m) => m.status === "active");

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Outcome-driven learning"
        title="Confidence calibration"
        description="Calibration is fitted only on decisions that later received a real outcome. Without enough history the engine says so instead of inventing improvement."
        image={IMAGES.balance}
        imageAlt="A brass balance scale beside case papers"
        actions={
          <button
            onClick={train}
            disabled={busy}
            className="rounded-sm bg-primary px-4 py-2 text-[12px] font-medium text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Training…" : "Train calibration"}
          </button>
        }
      />

      <div className="grid gap-4 px-5 py-6 sm:px-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {result?.insufficient && (
            <div className="rounded-sm border border-warn-line bg-warn-soft px-3 py-2.5 text-[12px] text-warn">
              {result.message}
            </div>
          )}
          {result && !result.insufficient && (
            <Panel title="Latest training run" hint={`${result.method} · ${result.status}`}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {METRICS.slice(0, 4).map(([key, label]) => (
                  <div key={key}>
                    <div className="tc-label">{label}</div>
                    <div className="tc-mono mt-1 text-[16px]">{result.metrics?.[key] ?? "—"}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 overflow-hidden rounded-lg border border-border">
                <div className="grid grid-cols-3 border-b border-border bg-background/60 px-2.5 py-1.5 text-[9px] uppercase tracking-wider text-muted-foreground">
                  <span>Method</span>
                  <span className="text-right">Brier</span>
                  <span className="text-right">ECE</span>
                </div>
                {(result.comparison || []).map((c) => (
                  <div key={c.method} className="grid grid-cols-3 border-b border-border/60 px-2.5 py-1.5 text-[11px] last:border-0">
                    <span className="text-foreground/85">{c.method}</span>
                    <span className="text-right tc-mono">{c.brier}</span>
                    <span className="text-right tc-mono">{c.ece}</span>
                  </div>
                ))}
                <div className="grid grid-cols-3 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                  <span>baseline (uncalibrated)</span>
                  <span className="text-right tc-mono">{result.baseline?.brier}</span>
                  <span className="text-right tc-mono">{result.baseline?.ece}</span>
                </div>
              </div>
            </Panel>
          )}

          <Panel title="Model versions" hint={`${items.length} version(s)`}>
            {loading ? (
              <Loading label="Loading models" />
            ) : items.length === 0 ? (
              <div className="text-[12px] text-muted-foreground">No calibration model has been fitted yet.</div>
            ) : (
              <div className="space-y-2">
                {items.map((m) => (
                  <div key={m.id} className="rounded-lg border border-border bg-background/40 px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="tc-mono text-[11px] text-foreground/85">{m.version}</span>
                        <span className="ml-2 text-[11px] text-muted-foreground">{m.method}</span>
                        <span className="ml-2 text-[10px] text-muted-foreground">n={m.sample_size}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset ${
                            m.status === "active"
                              ? "tc-good"
                              : m.status === "candidate"
                                ? "tc-warn"
                                : "bg-muted text-muted-foreground ring-border"
                          }`}
                        >
                          {m.status}
                        </span>
                        {m.status !== "active" && (
                          <button
                            onClick={() => rollback(m.id)}
                            className="text-[10px] text-primary hover:underline"
                          >
                            activate
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-3 text-[10px] text-muted-foreground">
                      <span>brier {m.metrics?.brier ?? "—"}</span>
                      <span>ece {m.metrics?.ece ?? "—"}</span>
                      <span>eval n={m.metrics?.eval_size ?? "—"}</span>
                    </div>
                    {m.notes && <div className="mt-1 text-[10px] text-muted-foreground">{m.notes}</div>}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Active model">
            {active ? (
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between"><span className="text-muted-foreground">version</span><span className="tc-mono">{active.version}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">method</span><span className="tc-mono">{active.method}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">samples</span><span className="tc-mono">{active.sample_size}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">ECE</span><span className="tc-mono">{active.metrics?.ece ?? "—"}</span></div>
              </div>
            ) : (
              <div className="text-[12px] text-muted-foreground">
                No active model. Decisions use the raw composite score, which is not a calibrated probability.
              </div>
            )}
          </Panel>

          <Panel title="Reliability diagram" hint={active ? "held-out evaluation window" : "no model"}>
            <div className="space-y-1">
              {(active?.metrics?.bins || []).map((b) => (
                <div key={b.bucket} className="flex items-center gap-2">
                  <span className="tc-mono w-14 shrink-0 text-[9px] text-muted-foreground">{b.bucket}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-foreground/50" style={{ width: `${Math.round(b.predicted * 100)}%` }} />
                  </div>
                  <span className="tc-mono w-10 shrink-0 text-right text-[9px] text-muted-foreground">
                    {b.n ? `${Math.round(b.observed * 100)}%` : "—"}
                  </span>
                </div>
              ))}
              {!active && <div className="text-[11px] text-muted-foreground">Train a model to populate the diagram.</div>}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
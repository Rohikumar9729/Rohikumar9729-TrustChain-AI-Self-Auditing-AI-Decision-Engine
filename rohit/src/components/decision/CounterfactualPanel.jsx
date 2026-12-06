import { useState } from "react";
import { runSimulation } from "@/lib/server-fns-learning";

export default function CounterfactualPanel({ decisionId }) {
  const [scenarios, setScenarios] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await runSimulation({ data: { decision_id: decisionId, kind: "counterfactual" } });
      setScenarios(res.scenarios);
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          onClick={run}
          disabled={busy}
          className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] text-foreground/80 transition-colors hover:bg-accent disabled:opacity-50"
        >
          {busy ? "Simulating…" : "Run counterfactuals"}
        </button>
        <span className="text-[10px] text-muted-foreground">Simulated only — never a historical record</span>
      </div>
      {error && <div className="mt-2 text-[11px] text-bad">{error}</div>}

      {scenarios && (
        <div className="mt-3 overflow-hidden rounded-lg border border-border">
          <div className="grid grid-cols-[1fr_auto_auto] gap-2 border-b border-border bg-background/60 px-2.5 py-1.5 text-[9px] uppercase tracking-wider text-muted-foreground">
            <span>Scenario</span>
            <span className="text-right">Decision</span>
            <span className="text-right">Δ conf</span>
          </div>
          {scenarios.map((s) => (
            <div
              key={s.scenario_id}
              className="grid grid-cols-[1fr_auto_auto] items-start gap-2 border-b border-border/60 px-2.5 py-2 last:border-0"
            >
              <div className="min-w-0">
                <div className="text-[11px] leading-snug text-foreground/85">{s.description}</div>
                <div className="mt-0.5 tc-mono text-[9px] text-muted-foreground">{s.scenario_id}</div>
                {(s.policy_changes || []).length > 0 && (
                  <div className="mt-1 text-[9px] text-warn">
                    {s.policy_changes.map((p) => `${p.policy_key}: ${p.from} → ${p.to}`).join(", ")}
                  </div>
                )}
              </div>
              <span
                className={`text-right text-[10px] ${s.changed ? "text-warn" : "text-muted-foreground"}`}
              >
                {String(s.predicted_decision).replace(/_/g, " ")}
              </span>
              <span
                className={`text-right tc-mono text-[10px] ${
                  s.delta_confidence > 0 ? "text-good" : s.delta_confidence < 0 ? "text-bad" : "text-muted-foreground"
                }`}
              >
                {s.delta_confidence > 0 ? "+" : ""}
                {s.delta_confidence}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
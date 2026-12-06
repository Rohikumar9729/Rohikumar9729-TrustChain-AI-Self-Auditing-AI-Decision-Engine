import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { IMAGES } from "@/lib/imagery";
import Panel from "@/components/Panel";
import DecisionBadge from "@/components/DecisionBadge";
import ConfidencePanel from "@/components/ConfidencePanel";
import PolicyPanel from "@/components/PolicyPanel";
import ConflictPanel from "@/components/ConflictPanel";
import EvidencePanel from "@/components/EvidencePanel";
import { Loading, ErrorNote } from "@/components/DataState";
import CounterfactualPanel from "@/components/decision/CounterfactualPanel";
import OutcomePanel from "@/components/decision/OutcomePanel";
import AttributionPanel from "@/components/decision/AttributionPanel";
import ReviewPanel from "@/components/decision/ReviewPanel";
import AuditPanel from "@/components/decision/AuditPanel";
import { useRecord } from "@/hooks/useRecords";

export const Route = createFileRoute("/_authed/decisions/$decisionId")({
  head: () => ({ meta: [{ title: "Decision trace — TrustChain AI" }] }),
  component: DecisionPage,
});

function DecisionPage() {
  const { decisionId } = Route.useParams();
  const { record: d, loading, error, reload } = useRecord("Decision", decisionId);

  if (loading) return <Loading label="Loading decision" />;
  if (error) return <div className="p-6"><ErrorNote error={error} /></div>;
  if (!d) return null;

  const t = d.trace || {};
  const hasOutcome = d.outcome_status === "favorable" || d.outcome_status === "adverse";

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow={`${d.case_number} · ${String(d.domain_id).replace(/_/g, " ")}`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <DecisionBadge decision={d.decision_code} />
            <span className="tc-mono text-[13px] font-normal text-muted-foreground">confidence {d.confidence}</span>
          </span>
        }
        description={d.explanation}
        image={IMAGES.balance}
        imageAlt="A brass balance scale beside case papers"
        actions={
          <Link
            to="/cases/$caseId"
            params={{ caseId: d.case_id }}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12px] text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to case
          </Link>
        }
      />

      <div className="grid gap-4 px-5 py-6 sm:px-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Panel title="Reason codes">
            <div className="flex flex-wrap gap-1.5">
              {(d.reason_codes || []).map((r) => (
                <span key={r} className="tc-mono rounded border border-border bg-background/60 px-2 py-1 text-[10px] text-foreground/85">
                  {r}
                </span>
              ))}
            </div>
            <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {(t.stages || []).map((s) => (
                <div key={s.stage} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-muted-foreground">{s.stage.replace(/_/g, " ")}</span>
                  <span className="tc-mono text-foreground/75">{s.detail}</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Evidence">
            <EvidencePanel evidence={t.evidence_view} />
          </Panel>

          <Panel title="Conflicts">
            <ConflictPanel conflicts={t.conflicts || []} />
          </Panel>

          <Panel title="Counterfactual analysis" hint="Re-runs the pipeline under modified assumptions">
            <CounterfactualPanel decisionId={d.id} />
          </Panel>

          <Panel title="Outcome feedback" hint="Actual results are kept separate from the prediction">
            <OutcomePanel decisionId={d.id} onSaved={reload} />
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Confidence breakdown">
            <ConfidencePanel confidence={t.confidence} />
          </Panel>

          <Panel title="Policies">
            <PolicyPanel evaluations={t.policy_evaluations || []} dense />
          </Panel>

          <Panel title="Uncertainty">
            <div className="space-y-1.5">
              {(t.uncertainty?.parts || []).map((p) => (
                <div key={p.key} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-muted-foreground">{p.label}</span>
                  <span className="tc-mono text-foreground/80">{p.value.toFixed(3)}</span>
                </div>
              ))}
              <div className="mt-1 border-t border-border pt-1.5 text-[11px] text-muted-foreground">
                aggregate {(t.uncertainty?.total ?? 0).toFixed(3)}
              </div>
            </div>
          </Panel>

          <Panel title="Error attribution">
            <AttributionPanel decisionId={d.id} hasOutcome={hasOutcome} />
          </Panel>

          <Panel title="Human review">
            <ReviewPanel decisionId={d.id} onSaved={reload} />
          </Panel>

          <Panel title="Audit trail">
            <AuditPanel decisionId={d.id} />
          </Panel>

          <Panel title="Versions">
            <div className="space-y-1 text-[11px]">
              {[
                ["pipeline", d.pipeline_version],
                ["model", d.model_version],
                ["policy", d.policy_version],
                ["prompt", t.meta?.prompt_version],
                ["domain", t.meta?.domain_version],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">{k}</span>
                  <span className="tc-mono text-foreground/80">{v || "—"}</span>
                </div>
              ))}
              <div className="mt-1 break-all border-t border-border pt-1.5 tc-mono text-[9px] text-muted-foreground">
                head {d.audit_head || "—"}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
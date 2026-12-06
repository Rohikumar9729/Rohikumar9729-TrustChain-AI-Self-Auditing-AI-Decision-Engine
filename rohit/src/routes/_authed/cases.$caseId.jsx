import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Gauge, ScanText, ArrowRight } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import DecisionBadge from "@/components/DecisionBadge";
import ConfidencePanel from "@/components/ConfidencePanel";
import ConflictPanel from "@/components/ConflictPanel";
import PolicyPanel from "@/components/PolicyPanel";
import EvidencePanel from "@/components/EvidencePanel";
import { Loading, Empty, ErrorNote } from "@/components/DataState";
import SourceList from "@/components/case/SourceList";
import AddSourceForm from "@/components/case/AddSourceForm";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useRecord, useRecords } from "@/hooks/useRecords";
import { evaluateCase, extractEvidence } from "@/lib/server-fns";
import { IMAGES } from "@/lib/imagery";

export const Route = createFileRoute("/_authed/cases/$caseId")({
  head: () => ({ meta: [{ title: "Case — TrustChain AI" }] }),
  component: CasePage,
});

function CasePage() {
  const { caseId } = Route.useParams();
  const { record: kase, loading, error, reload: reloadCase } = useRecord("Case", caseId);
  const sources = useRecords("Source", { case_id: caseId }, { sort: "source_id", limit: 100 });
  const claims = useRecords("Claim", { case_id: caseId }, { sort: "claim_id", limit: 300 });
  const conflicts = useRecords("Conflict", { case_id: caseId }, { sort: "-created_date", limit: 100 });
  const decisions = useRecords("Decision", { case_id: caseId }, { sort: "-created_date", limit: 50 });
  const [busy, setBusy] = useState(null);
  const [note, setNote] = useState(null);

  const latest = decisions.items[0];
  const trace = latest?.trace;

  const refreshAll = () => {
    sources.reload();
    claims.reload();
    conflicts.reload();
    decisions.reload();
    reloadCase();
  };

  const runExtract = async () => {
    setBusy("extract");
    setNote(null);
    try {
      const res = await extractEvidence({ data: { case_id: caseId } });
      setNote(`${res.claims} claim(s) extracted from ${res.sources} source(s).`);
      refreshAll();
    } catch (e) {
      setNote(String(e.message || e));
    } finally {
      setBusy(null);
    }
  };

  const runEvaluate = async () => {
    setBusy("evaluate");
    setNote(null);
    try {
      const res = await evaluateCase({ data: { case_id: caseId } });
      if (res.error) setNote(res.error);
      else window.location.href = `/decisions/${res.decision_id}`;
    } catch (e) {
      setNote(String(e.message || e));
    } finally {
      setBusy(null);
    }
  };

  if (loading) return <Loading label="Loading case" />;
  if (error) return <div className="p-6"><ErrorNote error={error} /></div>;
  if (!kase) return null;

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow={`${kase.case_number} · ${String(kase.domain_id).replace(/_/g, " ")}`}
        title={kase.title}
        description={kase.summary || "Evidence is collected, normalized and scored before any verdict is issued."}
        image={IMAGES.review}
        imageAlt="Reviewing printed case documents"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={runExtract}
              disabled={!!busy || sources.items.length === 0}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12px] text-foreground/80 transition-colors hover:bg-accent disabled:opacity-40"
            >
              <ScanText className="h-3.5 w-3.5" />
              {busy === "extract" ? "Extracting…" : "Extract evidence"}
            </button>
            <button
              onClick={runEvaluate}
              disabled={!!busy || claims.items.length === 0}
              className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[12px] font-medium text-primary-foreground disabled:opacity-40"
            >
              <Gauge className="h-3.5 w-3.5" />
              {busy === "evaluate" ? "Evaluating…" : "Evaluate"}
            </button>
          </div>
        }
      />

      <div className="space-y-4 px-5 py-6 sm:px-8">
        {note && (
          <div className="rounded-lg border border-border bg-card px-3 py-2 text-[11px] text-muted-foreground">{note}</div>
        )}

        <Tabs defaultValue="overview">
          <TabsList className="flex w-full flex-wrap justify-start gap-1 bg-transparent p-0">
            {[
              ["overview", "Overview"],
              ["sources", `Sources (${sources.items.length})`],
              ["evidence", `Evidence (${claims.items.length})`],
              ["conflicts", `Conflicts (${conflicts.items.length})`],
              ["policies", "Policies"],
            ].map(([value, label]) => (
              <TabsTrigger
                key={value}
                value={value}
                className="rounded-md border border-transparent px-3 py-1.5 text-[12px] data-[state=active]:border-border data-[state=active]:bg-card"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overview" className="mt-4 space-y-4">
            {!latest ? (
              <Panel title="No decision yet">
                <Empty
                  title="Nothing evaluated"
                  hint="Register the documents, extract the claims, then evaluate to produce an audited decision."
                />
              </Panel>
            ) : (
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="space-y-4 lg:col-span-2">
                  <Panel
                    title="Latest decision"
                    action={
                      <Link
                        to="/decisions/$decisionId"
                        params={{ decisionId: latest.id }}
                        className="flex items-center gap-1 text-[11px] text-primary hover:underline"
                      >
                        Full trace <ArrowRight className="h-3 w-3" />
                      </Link>
                    }
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <DecisionBadge decision={latest.decision_code} />
                      <span className="tc-mono text-[11px] text-muted-foreground">
                        confidence {latest.confidence}
                      </span>
                      {latest.reason_codes.map((r) => (
                        <span key={r} className="tc-mono rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {r}
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 text-[12.5px] leading-relaxed text-foreground/85">{latest.explanation}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(trace?.stages || []).map((s) => (
                        <span
                          key={s.stage}
                          className="rounded border border-border bg-background/60 px-1.5 py-0.5 text-[10px] text-muted-foreground"
                        >
                          {s.stage.replace(/_/g, " ")} · {s.detail}
                        </span>
                      ))}
                    </div>
                  </Panel>

                  <Panel title="Missing information">
                    {(trace?.missing?.critical || []).length === 0 ? (
                      <div className="text-[12px] text-muted-foreground">All mandatory requirements satisfied.</div>
                    ) : (
                      <div className="space-y-1.5">
                        {trace.missing.critical.map((m) => (
                          <div key={m.key} className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="text-bad">{m.label}</span>
                            <span className="text-[10px] text-muted-foreground">{m.reason}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {(trace?.missing?.optional || []).length > 0 && (
                      <div className="mt-3 space-y-1 border-t border-border pt-2">
                        {trace.missing.optional.map((m) => (
                          <div key={m.key} className="text-[11px] text-muted-foreground">
                            {m.label} — {m.reason}
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                </div>

                <Panel title="Confidence breakdown">
                  {trace ? <ConfidencePanel confidence={trace.confidence} /> : null}
                </Panel>
              </div>
            )}
          </TabsContent>

          <TabsContent value="sources" className="mt-4 space-y-3">
            <div className="flex justify-end">
              <AddSourceForm caseId={caseId} onDone={refreshAll} />
            </div>
            <Panel title="Registered sources">
              {sources.loading ? <Loading label="Loading sources" /> : <SourceList sources={sources.items} />}
            </Panel>
          </TabsContent>

          <TabsContent value="evidence" className="mt-4">
            <Panel title="Extracted evidence" hint="Extraction confidence is not factual truth">
              {trace?.evidence_view ? <EvidencePanel evidence={trace.evidence_view} /> : (
                <Empty title="No extracted evidence" hint="Run extraction to turn documents into structured claims." />
              )}
            </Panel>
          </TabsContent>

          <TabsContent value="conflicts" className="mt-4">
            <Panel title="Detected contradictions">
              <ConflictPanel conflicts={conflicts.items} />
            </Panel>
          </TabsContent>

          <TabsContent value="policies" className="mt-4">
            <Panel title="Policy evaluation">
              <PolicyPanel evaluations={trace?.policy_evaluations || []} />
            </Panel>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import DecisionBadge from "@/components/DecisionBadge";
import { Empty, Loading } from "@/components/DataState";
import { useRecords } from "@/hooks/useRecords";
import { IMAGES } from "@/lib/imagery";

export const Route = createFileRoute("/_authed/decisions/")({
  head: () => ({ meta: [{ title: "Decisions — TrustChain AI" }] }),
  component: DecisionsPage,
});

const OUTCOME_TONE = {
  favorable: "text-good",
  adverse: "text-bad",
  inconclusive: "text-info",
  pending: "text-muted-foreground",
};

function DecisionsPage() {
  const { items, loading } = useRecords("Decision", {}, { sort: "-created_date", limit: 100 });

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Decision ledger"
        title="Every verdict, on the record"
        description="Each row is a signed, reproducible decision with its confidence, its reason codes and its outcome status."
        image={IMAGES.structure}
        imageAlt="A quiet stairwell in warm daylight"
      />
      <div className="px-5 py-6 sm:px-8">
        <Panel dense title="Decisions" hint={`${items.length} record(s)`}>
          {loading ? (
            <Loading label="Loading decisions" />
          ) : items.length === 0 ? (
            <div className="p-4">
              <Empty title="No decisions yet" hint="Evaluate a case to produce the first audited decision." />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {items.map((d) => (
                <Link
                  key={d.id}
                  to="/decisions/$decisionId"
                  params={{ decisionId: d.id }}
                  className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/30 sm:grid-cols-[120px_1fr_auto_auto_auto] sm:px-5"
                >
                  <span className="tc-mono hidden text-[11px] text-muted-foreground sm:block">{d.case_number}</span>
                  <div className="min-w-0">
                    <DecisionBadge decision={d.decision_code} />
                    <div className="mt-1 truncate tc-mono text-[10px] text-muted-foreground">
                      {(d.reason_codes || []).join(" · ")}
                    </div>
                  </div>
                  <div className="hidden w-20 sm:block">
                    <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary/80" style={{ width: `${d.confidence || 0}%` }} />
                    </div>
                  </div>
                  <span className="tc-mono text-right text-[12px] text-foreground/85">{d.confidence}</span>
                  <div className="flex items-center gap-2">
                    <span className={`hidden text-[10px] sm:block ${OUTCOME_TONE[d.outcome_status] || ""}`}>
                      {d.outcome_status}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
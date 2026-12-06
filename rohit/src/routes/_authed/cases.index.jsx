import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRight, Plus, Sparkles } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import { Empty, Loading, ErrorNote } from "@/components/DataState";
import NewCaseForm from "@/components/case/NewCaseForm";
import { useRecords } from "@/hooks/useRecords";
import { IMAGES } from "@/lib/imagery";
import { seedSampleCase } from "@/lib/server-fns";

const TONE = {
  intake: "bg-muted text-muted-foreground ring-border",
  extracting: "tc-info",
  evaluated: "tc-good",
  reviewed: "tc-warn",
  closed: "bg-muted text-muted-foreground ring-border",
  failed: "tc-bad",
};

export const Route = createFileRoute("/_authed/cases/")({
  head: () => ({ meta: [{ title: "Cases — TrustChain AI" }] }),
  component: CasesPage,
});

function CasesPage() {
  const { items, loading, error } = useRecords("Case", {}, { sort: "-created_date", limit: 100 });
  const [showForm, setShowForm] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const seed = async () => {
    setSeeding(true);
    try {
      const res = await seedSampleCase();
      window.location.href = `/cases/${res.case_id}`;
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Intake"
        title="Decision cases"
        description="Every case carries its sources, its extracted evidence and the full record of how it was decided."
        image={IMAGES.archive}
        imageAlt="Shelves of case files"
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={seed}
              disabled={seeding}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12px] text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {seeding ? "Loading…" : "Sample case"}
            </button>
            <button
              onClick={() => setShowForm((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[12px] font-medium text-primary-foreground"
            >
              <Plus className="h-3.5 w-3.5" /> New case
            </button>
          </div>
        }
      />

      <div className="space-y-4 px-5 py-6 sm:px-8">
        {showForm && <NewCaseForm />}
        <ErrorNote error={error} />

        <Panel dense title="All cases" hint={`${items.length} record(s)`}>
          {loading ? (
            <Loading label="Loading cases" />
          ) : items.length === 0 ? (
            <div className="p-4">
              <Empty
                title="No cases yet"
                hint="Create a case, or load the sample insurance claim to see the full pipeline run end to end."
                action={
                  <button onClick={seed} className="rounded-lg bg-primary px-3 py-1.5 text-[12px] text-primary-foreground">
                    Load sample case
                  </button>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {items.map((c) => (
                <Link
                  key={c.id}
                  to="/cases/$caseId"
                  params={{ caseId: c.id }}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/30 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tc-mono text-[11px] text-muted-foreground">{c.case_number}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset ${TONE[c.status] || TONE.intake}`}
                      >
                        {String(c.status).replace(/_/g, " ")}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[13px] text-foreground/90">{c.title}</div>
                  </div>
                  <div className="hidden text-right sm:block">
                    <div className="tc-mono text-[11px] text-muted-foreground">{c.decision_count || 0} decision(s)</div>
                    <div className="text-[10px] text-muted-foreground">
                      {c.last_evaluated_at
                        ? new Date(c.last_evaluated_at).toLocaleString("en-GB", { timeZone: "UTC" })
                        : "not evaluated"}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
import { createFileRoute, Link } from "@tanstack/react-router";
import PageHeader from "@/components/PageHeader";
import KpiRow from "@/components/dashboard/KpiRow";
import ConfidenceChart, { bucketsFrom } from "@/components/dashboard/ConfidenceChart";
import PipelineRail from "@/components/dashboard/PipelineRail";
import RecentDecisions from "@/components/dashboard/RecentDecisions";
import DriftPanel from "@/components/dashboard/DriftPanel";
import PhotoBand from "@/components/PhotoBand";
import { IMAGES } from "@/lib/imagery";
import { useRecords } from "@/hooks/useRecords";

export const Route = createFileRoute("/_authed/")({
  head: () => ({ meta: [{ title: "Control room — TrustChain AI" }] }),
  component: Dashboard,
});

function Dashboard() {
  const decisions = useRecords("Decision", {}, { sort: "-created_date", limit: 200 });
  const conflicts = useRecords(
    "Conflict",
    { severity: "CRITICAL", resolution_status: "open" },
    { sort: "-created_date", limit: 100 }
  );
  const models = useRecords("CalibrationModel", { status: "active" }, { sort: "-created_date", limit: 5 });

  const total = decisions.items.length;
  const approved = decisions.items.filter((d) => d.decision_code === "APPROVE").length;
  const activeModel = models.items[0];

  const kpis =
    total > 0
      ? [
          { label: "Decisions audited", value: String(total), delta: "hash-chained", tone: "text-foreground" },
          {
            label: "Auto-approve rate",
            value: `${Math.round((approved / total) * 1000) / 10}%`,
            delta: `${approved} approved`,
            tone: "text-good",
          },
          {
            label: "Expected calibration error",
            value: activeModel ? String(activeModel.metrics?.ece ?? "—") : "uncalibrated",
            delta: activeModel ? activeModel.version : "needs outcomes",
            tone: "text-info",
          },
          {
            label: "Open critical conflicts",
            value: String(conflicts.items.length),
            delta: "awaiting review",
            tone: "text-warn",
          },
        ]
      : undefined;

  const rows =
    total > 0
      ? decisions.items.slice(0, 5).map((d) => ({
          id: d.case_number || d.id.slice(-6),
          recordId: d.id,
          case: d.case_number || "—",
          decision: d.decision_code,
          confidence: d.confidence,
          reasons: (d.reason_codes || []).join(" · "),
        }))
      : undefined;

  return (
    <div className="tc-grid-bg min-h-screen">
      <PageHeader
        eyebrow="Decision control room"
        title="Every decision, traceable."
        description="Evidence in, audited decision out. Each verdict carries its provenance, its contradictions, its policy checks and a tamper-evident record."
        image={IMAGES.documents}
        imageAlt="Printed case documents on a desk"
        actions={
          <Link
            to="/cases"
            className="rounded-sm bg-primary px-4 py-2 text-[12px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Open a case
          </Link>
        }
      />

      <div className="space-y-5 px-5 py-8 sm:px-8">
        {!total && (
          <div className="flex items-center gap-2 rounded-sm border border-warn-line bg-warn-soft px-3 py-2 text-[11.5px] text-warn">
            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
            Illustrative sample figures. Load the sample case to generate live decisions.
          </div>
        )}

        <KpiRow kpis={kpis} />

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ConfidenceChart buckets={bucketsFrom(decisions.items)} sampleSize={total || undefined} />
          </div>
          <DriftPanel />
        </div>

        <PipelineRail />

        <div className="grid gap-5 sm:grid-cols-3">
          <PhotoBand src={IMAGES.archive} height="h-36" caption="Evidence · provenance roots" />
          <PhotoBand src={IMAGES.balance} height="h-36" caption="Policy · deterministic checks" />
          <PhotoBand src={IMAGES.review} height="h-36" caption="Review · human in the loop" />
        </div>

        <RecentDecisions rows={rows} />
      </div>
    </div>
  );
}
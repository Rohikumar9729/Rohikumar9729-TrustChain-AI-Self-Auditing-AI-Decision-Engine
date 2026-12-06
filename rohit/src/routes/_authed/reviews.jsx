import { createFileRoute, Link } from "@tanstack/react-router";
import PageHeader from "@/components/PageHeader";
import { IMAGES } from "@/lib/imagery";
import Panel from "@/components/Panel";
import { Loading, Empty } from "@/components/DataState";
import { useRecords } from "@/hooks/useRecords";

export const Route = createFileRoute("/_authed/reviews")({
  head: () => ({ meta: [{ title: "Human review — TrustChain AI" }] }),
  component: ReviewsPage,
});

const TONE = {
  APPROVE: "tc-good",
  REJECT: "tc-bad",
  REQUEST_MORE_INFORMATION: "tc-info",
  ESCALATE: "tc-warn",
};

function ReviewsPage() {
  const { items, loading } = useRecords("HumanReview", {}, { sort: "-created_date", limit: 100 });

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Human in the loop"
        title="Reviews"
        description="The original machine decision is never overwritten. A review records who acted, why, and what they decided instead."
        image={IMAGES.review}
        imageAlt="Reviewing printed documents by hand"
      />
      <div className="px-5 py-6 sm:px-8">
        <Panel dense title="Review records" hint={`${items.length} record(s)`}>
          {loading ? (
            <Loading label="Loading reviews" />
          ) : items.length === 0 ? (
            <div className="p-4">
              <Empty title="No reviews yet" hint="Reviews appear here when a decision is routed for human confirmation." />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {items.map((r) => (
                <div key={r.id} className="px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset ${TONE[r.action] || TONE.ESCALATE}`}>
                        {String(r.action).replace(/_/g, " ")}
                      </span>
                      <span className="tc-mono text-[10px] text-muted-foreground">{r.reviewer_name}</span>
                    </div>
                    <Link
                      to="/decisions/$decisionId"
                      params={{ decisionId: r.decision_id }}
                      className="text-[11px] text-primary hover:underline"
                    >
                      Open decision
                    </Link>
                  </div>
                  <div className="mt-1 text-[12px] text-foreground/85">{r.reason}</div>
                  {r.comments && <div className="mt-0.5 text-[11px] text-muted-foreground">{r.comments}</div>}
                  <div className="mt-1 tc-mono text-[10px] text-muted-foreground">
                    revised → {r.revised_decision} · {new Date(r.created_date).toLocaleString("en-GB", { timeZone: "UTC" })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
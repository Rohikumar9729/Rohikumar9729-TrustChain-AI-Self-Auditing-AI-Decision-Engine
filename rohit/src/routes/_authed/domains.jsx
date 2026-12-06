import { createFileRoute } from "@tanstack/react-router";
import PageHeader from "@/components/PageHeader";
import { IMAGES } from "@/lib/imagery";
import Panel from "@/components/Panel";
import { getDomain } from "@/lib/engine/domain";

export const Route = createFileRoute("/_authed/domains")({
  head: () => ({ meta: [{ title: "Domains — TrustChain AI" }] }),
  component: DomainsPage,
});

function DomainsPage() {
  const domain = getDomain("insurance_claim");

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Configuration"
        title="Domain configuration"
        description="The engine is domain-agnostic. Requirements, weights, thresholds and source reliability live here, not in the decision code."
        image={IMAGES.archive}
        imageAlt="Ordered archive shelves"
      />
      <div className="grid gap-4 px-5 py-6 sm:px-8 lg:grid-cols-2">
        <Panel title="Identity" hint={domain.domain_id}>
          <div className="space-y-1.5 text-[12px]">
            <Row k="name" v={domain.name} />
            <Row k="version" v={domain.version} />
            <Row k="auto-approve threshold" v={domain.thresholds.approve} />
            <Row k="rejection floor" v={domain.thresholds.reject_below} />
            <Row k="freshness window" v={`${domain.freshness.max_age_days} days`} />
          </div>
        </Panel>

        <Panel title="Confidence weights">
          <div className="space-y-1.5">
            {Object.entries(domain.weights).map(([k, v]) => (
              <div key={k} className="flex items-center gap-2">
                <span className="tc-mono w-4 text-[11px] text-muted-foreground">{k}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary/70" style={{ width: `${v * 100 * 2.2}%` }} />
                </div>
                <span className="tc-mono w-10 text-right text-[11px] text-foreground/80">{v}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
            Confidence = 100 × Σ (weight × factor). Every factor is measured from the record, never estimated by a model.
          </p>
        </Panel>

        <Panel title="Required attributes">
          <div className="space-y-1.5">
            {domain.required_attributes.map((a) => (
              <div key={a.attribute} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-foreground/85">{a.label}</span>
                <span className={`text-[10px] ${a.critical ? "text-bad" : "text-muted-foreground"}`}>
                  {a.critical ? "critical" : "optional"}
                </span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Source reliability profiles">
          <div className="space-y-1.5">
            {Object.entries(domain.source_reliability).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-foreground/85">{k.replace(/_/g, " ")}</span>
                <span className="tc-mono text-[11px] text-muted-foreground">{v.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Row({ k, v }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{k}</span>
      <span className="tc-mono text-foreground/85">{v}</span>
    </div>
  );
}
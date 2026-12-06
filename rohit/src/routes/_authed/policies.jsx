import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import { Loading } from "@/components/DataState";
import { useRecords } from "@/hooks/useRecords";
import { getDomain } from "@/lib/engine/domain";
import { createPolicy } from "@/lib/server-fns-records";

export const Route = createFileRoute("/_authed/policies")({
  head: () => ({ meta: [{ title: "Policies — TrustChain AI" }] }),
  component: PoliciesPage,
});

const OPS = ["eq", "neq", "gt", "gte", "lt", "lte", "in", "not_in"];

function PoliciesPage() {
  const { items, loading, reload } = useRecords("Policy", {}, { sort: "-created_date", limit: 100 });
  const domain = getDomain("insurance_claim");
  const [form, setForm] = useState({ policy_key: "", name: "", attribute: "", op: "lte", value: "", enforcement: "soft" });
  const [busy, setBusy] = useState(false);

  const effective = items.length ? items : domain.policies.map((p) => ({ ...p, id: p.policy_key, version: 1 }));

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await createPolicy({ data: {
        policy_key: form.policy_key.toUpperCase().replace(/[^A-Z0-9_]/g, "_"),
        domain_id: "insurance_claim",
        name: form.name,
        description: "Custom policy added from the console",
        priority: 60,
        enforcement: form.enforcement,
        on_fail: form.enforcement === "hard" ? "REJECT" : "REVIEW_REQUIRED",
        conditions: [
          {
            attribute: form.attribute,
            op: form.op,
            value: form.value,
            label: `${form.attribute} ${form.op} ${form.value}`,
          },
        ],
        version: 1,
        active: true,
      } });
      setForm({ policy_key: "", name: "", attribute: "", op: "lte", value: "", enforcement: "soft" });
      reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Deterministic constraints"
        title="Policies"
        description="Policies are evaluated in code, not by a model. A hard constraint always overrides a high confidence score."
      />
      <div className="grid gap-4 px-5 py-6 sm:px-8 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <Panel title={items.length ? "Custom policies" : "Domain policy set"} hint={`${effective.length} active`}>
            {loading ? (
              <Loading label="Loading policies" />
            ) : (
              <div className="space-y-2">
                {effective.map((p) => (
                  <div key={p.id || p.policy_key} className="rounded-lg border border-border bg-background/40 px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[12.5px] text-foreground/90">{p.name}</div>
                        <div className="tc-mono text-[10px] text-muted-foreground">
                          {p.policy_key}@{p.version || 1} · priority {p.priority}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset ${
                          p.enforcement === "hard"
                            ? "tc-bad"
                            : p.enforcement === "escalation"
                              ? "tc-warn"
                              : "bg-muted text-muted-foreground ring-border"
                        }`}
                      >
                        {p.enforcement}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-0.5">
                      {(p.conditions || []).map((c, i) => (
                        <div key={i} className="tc-mono text-[10px] text-muted-foreground">
                          {c.attribute} {c.op} {JSON.stringify(c.value)}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <Panel title="Add a policy">
          <form onSubmit={add} className="space-y-2">
            <Input label="Key" value={form.policy_key} onChange={(v) => setForm({ ...form, policy_key: v })} placeholder="POL_CUSTOM_LIMIT" />
            <Input label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Custom ceiling" />
            <Input label="Attribute" value={form.attribute} onChange={(v) => setForm({ ...form, attribute: v })} placeholder="claim_amount" />
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="tc-label">Operator</span>
                <select
                  value={form.op}
                  onChange={(e) => setForm({ ...form, op: e.target.value })}
                  className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
                >
                  {OPS.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
              <Input label="Value" value={form.value} onChange={(v) => setForm({ ...form, value: v })} placeholder="200000" />
            </div>
            <label className="block">
              <span className="tc-label">Enforcement</span>
              <select
                value={form.enforcement}
                onChange={(e) => setForm({ ...form, enforcement: e.target.value })}
                className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
              >
                <option value="soft">soft</option>
                <option value="escalation">escalation</option>
                <option value="hard">hard</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={busy || !form.policy_key || !form.attribute}
              className="w-full rounded-md bg-primary px-3 py-2 text-[11px] font-medium text-primary-foreground disabled:opacity-50"
            >
              {busy ? "Saving…" : "Create policy"}
            </button>
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              New policies take effect on the next evaluation. Existing decisions keep the policy version they were
              evaluated with.
            </p>
          </form>
        </Panel>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="tc-label">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
      />
    </label>
  );
}
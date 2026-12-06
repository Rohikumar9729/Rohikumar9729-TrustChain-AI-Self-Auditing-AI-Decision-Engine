import { useState } from "react";
import { createCase } from "@/lib/server-fns";

export default function NewCaseForm() {
  const [form, setForm] = useState({ title: "", subject_ref: "", claim_amount: "", policy_number: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await createCase({
        data: {
          title: form.title,
          subject_ref: form.subject_ref || "APPLICANT",
          context: {
            claim_amount: form.claim_amount ? Number(form.claim_amount) : undefined,
            policy_number: form.policy_number || undefined,
          },
        },
      });
      window.location.href = `/cases/${res.id}`;
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="tc-label mb-3">New decision case</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Case title" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
        <Field label="Claimant reference" value={form.subject_ref} onChange={(v) => setForm({ ...form, subject_ref: v })} />
        <Field label="Policy number" value={form.policy_number} onChange={(v) => setForm({ ...form, policy_number: v })} />
        <Field label="Claim amount" value={form.claim_amount} onChange={(v) => setForm({ ...form, claim_amount: v })} type="number" />
      </div>
      {error && <div className="mt-3 text-[11px] text-bad">{String(error.message || error)}</div>}
      <div className="mt-4 flex items-center gap-2">
        <button
          type="submit"
          disabled={busy || form.title.trim().length < 2}
          className="rounded-lg bg-primary px-3.5 py-2 text-[12px] font-medium text-primary-foreground disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create case"}
        </button>
        <span className="text-[11px] text-muted-foreground">Then add documents and run extraction.</span>
      </div>
    </form>
  );
}

function Field({ label, value, onChange, required }) {
  return (
    <label className="block">
      <span className="tc-label">{label}</span>
      <input
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-primary/60"
      />
    </label>
  );
}
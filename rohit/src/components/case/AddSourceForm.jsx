import { useState } from "react";
import { Plus } from "lucide-react";
import { addSource } from "@/lib/server-fns";

const CATEGORIES = [
  "policy_document",
  "invoice",
  "medical_record",
  "identity_document",
  "statement",
  "api_record",
  "other",
];

const VERIFICATIONS = ["unverified", "partially_verified", "verified", "suspicious"];

export default function AddSourceForm({ caseId, onDone }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    category: "invoice",
    filename: "",
    text: "",
    verification_status: "unverified",
    document_date: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await addSource({
        data: {
          case_id: caseId,
          category: form.category,
          filename: form.filename || `${form.category}.txt`,
          text: form.text,
          verification_status: form.verification_status,
          document_date: form.document_date || undefined,
        },
      });
      setForm({ ...form, filename: "", text: "" });
      setOpen(false);
      onDone?.();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <Plus className="h-3.5 w-3.5" /> Add source
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-border bg-background/50 p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="tc-label">Category</span>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="tc-label">Verification</span>
          <select
            value={form.verification_status}
            onChange={(e) => setForm({ ...form, verification_status: e.target.value })}
            className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
          >
            {VERIFICATIONS.map((v) => (
              <option key={v} value={v}>
                {v.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="tc-label">Filename</span>
          <input
            value={form.filename}
            onChange={(e) => setForm({ ...form, filename: e.target.value })}
            placeholder="invoice_oct.txt"
            className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
          />
        </label>
        <label className="block">
          <span className="tc-label">Document date</span>
          <input
            type="date"
            value={form.document_date}
            onChange={(e) => setForm({ ...form, document_date: e.target.value })}
            className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px]"
          />
        </label>
      </div>
      <label className="mt-2 block">
        <span className="tc-label">Document text</span>
        <textarea
          required
          value={form.text}
          onChange={(e) => setForm({ ...form, text: e.target.value })}
          rows={5}
          placeholder={"Claimant Name: …\nInvoice Total: …\nIncident Date: …"}
          className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 font-mono text-[11px] leading-relaxed"
        />
      </label>
      {error && <div className="mt-2 text-[11px] text-bad">{String(error.message || error)}</div>}
      <div className="mt-2 flex items-center gap-2">
        <button
          type="submit"
          disabled={busy || form.text.trim().length < 1}
          className="rounded-md bg-primary px-3 py-1.5 text-[11px] font-medium text-primary-foreground disabled:opacity-50"
        >
          {busy ? "Registering…" : "Register source"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-[11px] text-muted-foreground">
          Cancel
        </button>
      </div>
    </form>
  );
}
import { Loader2 } from "lucide-react";

export function Loading({ label = "Loading" }) {
  return (
    <div className="flex items-center gap-2 px-1 py-6 text-[12px] text-muted-foreground">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
      {label}
    </div>
  );
}

export function Empty({ title, hint, action }) {
  return (
    <div className="rounded-sm border border-dashed border-border px-4 py-10 text-center">
      <div className="tc-display text-[17px] text-foreground">{title}</div>
      {hint && <div className="mx-auto mt-2 max-w-sm text-[11.5px] leading-relaxed text-muted-foreground">{hint}</div>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return (
    <div className="rounded-sm border border-bad-line bg-bad-soft px-3.5 py-2.5 text-[11.5px] text-bad">
      {String(error.message || error)}
    </div>
  );
}
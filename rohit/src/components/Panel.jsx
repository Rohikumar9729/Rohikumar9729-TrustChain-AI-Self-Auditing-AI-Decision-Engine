import { cn } from "@/lib/utils";

export default function Panel({ title, hint, action, children, className, dense }) {
  return (
    <section className={cn("rounded-sm border border-border bg-card", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="tc-label">{title}</div>
            {hint && <div className="mt-1.5 truncate text-[11.5px] text-muted-foreground">{hint}</div>}
          </div>
          {action}
        </header>
      )}
      <div className={dense ? "" : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}
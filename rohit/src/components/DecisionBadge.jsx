import { cn } from "@/lib/utils";

const STYLES = {
  APPROVE: "tc-good",
  REJECT: "tc-bad",
  MANUAL_REVIEW: "tc-warn",
  INSUFFICIENT_INFORMATION: "tc-info",
};

const LABELS = {
  APPROVE: "Approve",
  REJECT: "Reject",
  MANUAL_REVIEW: "Manual review",
  INSUFFICIENT_INFORMATION: "Insufficient info",
};

export default function DecisionBadge({ decision, className }) {
  if (!decision) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
        STYLES[decision] || "tc-neutral",
        className
      )}
    >
      <span className="h-1 w-1 rounded-full bg-current opacity-70" />
      {LABELS[decision] || decision}
    </span>
  );
}
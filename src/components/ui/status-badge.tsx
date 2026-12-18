import { STATUS_LABEL } from "@/lib/bill";
import type { BillStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

const tone: Record<BillStatus, string> = {
  pending: "bg-pending-soft text-pending",
  partial: "bg-partial-soft text-partial",
  paid: "bg-paid-soft text-paid",
  overdue: "bg-overdue-soft text-overdue",
  cancelled: "bg-transparent text-ink-3 shadow-inset",
};

const dot: Record<BillStatus, string> = {
  pending: "bg-pending",
  partial: "bg-partial",
  paid: "bg-paid",
  overdue: "bg-overdue",
  cancelled: "bg-ink-4",
};

export function StatusBadge({ status, className }: { status: BillStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-pill px-2.5 text-xs font-medium whitespace-nowrap",
        tone[status],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-pill", dot[status])} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}
